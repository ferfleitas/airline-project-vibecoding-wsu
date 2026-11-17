import type { Authority } from "@/lib/contract";
import { ORCHESTRATOR_NODE } from "@/lib/graph-ids";
import { SEAT_IDS } from "@/lib/seat-ids";

export { ORCHESTRATOR_NODE };

/** A declared agent has no deterministic tool behind it, so it may not hard-block or coordinate. */
export const CUSTOM_AUTHORITIES = ["soft_recommend", "event_producer"] as const;
export type CustomAuthority = (typeof CUSTOM_AUTHORITIES)[number] & Authority;

export const MAX_CUSTOM_AGENTS = 12;

export type CustomAgent = {
  id: string;
  name: string;
  role: string;
  authority: CustomAuthority;
  humanCounterpart: string;
  connectsTo: string[];
  rules: string[];
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CustomAgentInput = Pick<CustomAgent, "name" | "role" | "authority" | "humanCounterpart" | "connectsTo" | "rules" | "enabled">;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isCustomAuthority(value: unknown): value is CustomAuthority {
  return typeof value === "string" && CUSTOM_AUTHORITIES.some((item) => item === value);
}

export function isCustomAgentId(value: unknown): value is string {
  return typeof value === "string" && /^custom-[a-z0-9]{8}$/.test(value);
}

export function newCustomAgentId(): string {
  return `custom-${globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`;
}

function text(value: unknown, label: string, max: number, required: boolean): string {
  if (value === undefined && !required) return "";
  if (typeof value !== "string") throw new Error(`${label} must be text`);
  const trimmed = value.trim();
  if (required && trimmed.length === 0) throw new Error(`${label} is required`);
  if (trimmed.length > max) throw new Error(`${label} is longer than ${max} characters`);
  return trimmed;
}

function lines(value: unknown, label: string, maxItems: number, maxLength: number): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error(`${label} must be a list`);
  const cleaned = value.map((item, index) => {
    if (typeof item !== "string") throw new Error(`${label}[${index}] must be text`);
    return item.trim();
  }).filter((item) => item.length > 0);
  if (cleaned.length > maxItems) throw new Error(`${label} has more than ${maxItems} entries`);
  for (const item of cleaned) {
    if (item.length > maxLength) throw new Error(`An entry in ${label} is longer than ${maxLength} characters`);
  }
  return [...new Set(cleaned)];
}

/** Valid targets are the five seats, the orchestrator, and other declared agents. */
export function validTargets(customIds: readonly string[]): string[] {
  return [...SEAT_IDS, ORCHESTRATOR_NODE, ...customIds];
}

export function parseCustomAgentInput(value: unknown, selfId: string, customIds: readonly string[]): CustomAgentInput {
  if (!isRecord(value)) throw new Error("Send the agent as a JSON object");
  if (!isCustomAuthority(value.authority)) {
    throw new Error("Authority must be soft_recommend or event_producer. A declared agent cannot hard-block or coordinate.");
  }
  if (value.enabled !== undefined && typeof value.enabled !== "boolean") throw new Error("enabled must be true or false");
  const allowed = new Set(validTargets(customIds).filter((id) => id !== selfId));
  const connectsTo = lines(value.connectsTo, "connectsTo", 20, 40);
  for (const target of connectsTo) {
    if (!allowed.has(target)) throw new Error(`${target} is not an agent on this desk`);
  }
  return {
    name: text(value.name, "Name", 80, true),
    role: text(value.role, "Role", 160, true),
    authority: value.authority,
    humanCounterpart: text(value.humanCounterpart, "Human counterpart", 120, false),
    connectsTo,
    rules: lines(value.rules, "rules", 40, 500),
    enabled: value.enabled ?? true,
  };
}

export function parseStoredCustomAgent(value: unknown): CustomAgent | null {
  if (!isRecord(value) || !isCustomAgentId(value.id)) return null;
  if (typeof value.createdAt !== "string" || typeof value.updatedAt !== "string") return null;
  try {
    const input = parseCustomAgentInput({ ...value, connectsTo: [] }, value.id, []);
    const connectsTo = Array.isArray(value.connectsTo)
      ? value.connectsTo.filter((item): item is string => typeof item === "string")
      : [];
    return { id: value.id, ...input, connectsTo, createdAt: value.createdAt, updatedAt: value.updatedAt };
  } catch {
    return null;
  }
}
