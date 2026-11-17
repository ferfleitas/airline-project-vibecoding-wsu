import type { AgentReport, Authority } from "@/lib/contract";
import { seatContract, type SeatId } from "@/lib/regulatory-engine";
import { SEAT_IDS } from "@/lib/seat-ids";

export { SEAT_IDS };

const CANNOT: Record<SeatId, readonly string[]> = {
  "weather-atc": [
    "Does not recommend hold, continue, or divert.",
    "Does not declare the airport closed unless the airport operator or the FAA has said so.",
  ],
  dispatch: [
    "Does not choose hold, continue, or divert.",
    "Does not treat a flexibility figure as legal holding fuel.",
  ],
  crew: [
    "Does not extend a duty clock.",
    "Does not clear an option when the clocks disagree or Table B is not loaded.",
  ],
  passenger: [
    "Does not outrank a hard block.",
    "Does not choose a destination.",
    "Does not average the keynote load and the workbook load.",
  ],
  maintenance: [
    "Does not pick an airport.",
    "Does not declare the aircraft airworthy without the MEL record.",
  ],
};

export type ProfileOverlay = {
  id: string;
  name: string;
  role: string;
  rules: string[];
};

export type AgentEditorModel = {
  id: SeatId;
  name: string;
  role: string;
  authority: Authority;
  ruleIds: string[];
  rules: string[];
  cannot: string[];
  documentText: string;
  updatedAt: string | null;
  customized: boolean;
  finding: string;
  recommendation: string;
  unknowns: string[];
  evidence: { source: string; ref: string; statement: string }[];
  humanCounterpart: string;
  inputs: string[];
  fileName: string;
};

export function isSeatId(value: unknown): value is SeatId {
  return typeof value === "string" && SEAT_IDS.some((id) => id === value);
}

export function defaultDocument(report: AgentReport): Record<string, unknown> {
  const id = report.identity.id;
  if (!isSeatId(id)) throw new Error(`Agent ${id} is not a seat on this desk`);
  const seat = seatContract(id);
  return {
    id,
    name: report.identity.name,
    role: report.identity.role,
    authority: seat.authority,
    ruleIds: [...seat.ruleIds],
    rules: [...report.rules],
    cannot: [...CANNOT[id]],
  };
}

export function applyOverlay(report: AgentReport, overlay: ProfileOverlay | undefined): AgentReport {
  if (!overlay || overlay.id !== report.identity.id) return report;
  return {
    ...report,
    identity: {
      ...report.identity,
      name: overlay.name,
      role: overlay.role,
    },
    rules: overlay.rules,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredText(value: unknown, label: string, max: number): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${label} must be a non-empty string`);
  }
  if (value.trim().length > max) throw new Error(`${label} is longer than ${max} characters`);
  return value.trim();
}

function stringList(value: unknown, label: string, fallback: string[]): string[] {
  if (value === undefined) return fallback;
  if (!Array.isArray(value)) throw new Error(`${label} must be a list of strings`);
  if (value.length > 40) throw new Error(`${label} has more than 40 lines`);
  return value.map((item, index) => {
    if (typeof item !== "string" || item.trim().length === 0) {
      throw new Error(`${label}[${index}] must be a non-empty string`);
    }
    if (item.trim().length > 500) throw new Error(`${label}[${index}] is longer than 500 characters`);
    return item.trim();
  });
}

export function normalizeDocument(id: SeatId, value: unknown, fallback: Record<string, unknown>): {
  name: string;
  role: string;
  rules: string[];
  document: Record<string, unknown>;
} {
  if (!isRecord(value)) throw new Error("Agent JSON must be an object");
  const fallbackRules = stringList(fallback.rules, "rules", []);
  const fallbackCannot = stringList(fallback.cannot, "cannot", []);
  const name = requiredText(value.name, "name", 80);
  const role = requiredText(value.role, "role", 160);
  const rules = stringList(value.rules, "rules", fallbackRules);
  const cannot = stringList(value.cannot, "cannot", fallbackCannot);
  if (value.id !== undefined && value.id !== id) throw new Error("id does not match this agent");
  const seat = seatContract(id);
  const document: Record<string, unknown> = { ...value };
  document.id = id;
  document.name = name;
  document.role = role;
  document.authority = seat.authority;
  document.ruleIds = [...seat.ruleIds];
  document.rules = rules;
  document.cannot = cannot;
  return { name, role, rules, document };
}

export function parseDocumentText(text: string): unknown {
  if (text.length > 20000) throw new Error("Agent JSON is larger than 20,000 characters");
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("Agent JSON is not valid JSON");
  }
}
