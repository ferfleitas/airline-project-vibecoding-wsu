import { listAgentCatalog } from "@/lib/agent-catalog";
import type { SavedProfile } from "@/lib/agent-store";
import type { AgentReport, Authority } from "@/lib/contract";
import type { CustomAgent } from "@/lib/custom-agents";

/**
 * One list of every agent the console knows about, with an honest status:
 * - runtime:  executed by this app on every request (seats and orchestrator)
 * - declared: present in disruption_agent_system_v2.json, never executed here
 * - custom:   declared by an operator on this console, never executed here
 */
export type RegistryStatus = "runtime" | "declared" | "custom";
export type RegistryKind = "seat" | "orchestrator" | "declared" | "custom";

export type RegistryEntry = {
  id: string;
  name: string;
  role: string;
  kind: RegistryKind;
  status: RegistryStatus;
  authority: Authority | null;
  humanCounterpart: string;
  implementation: string;
  source: string;
  inputs: string[];
  outputs: string[];
  lastModified: string | null;
  customized: boolean;
  lastRun: string;
  enabled: boolean;
};

export const NOT_CONFIGURED = "Not configured in current runtime";

const LAST_RUN_RUNTIME = "Computed on each request. Not recorded.";
const LAST_RUN_NEVER = "Never executed on this console";

const SEAT_FILE: Record<string, string> = {
  "weather-atc": "lib/agents/weather-atc.ts",
  dispatch: "lib/agents/aircraft.ts",
  crew: "lib/agents/crew.ts",
  passenger: "lib/agents/passenger.ts",
  maintenance: "lib/agents/maintenance.ts",
};

const SEAT_OUTPUTS = ["Finding", "Recommendation", "Unknowns", "Evidence"];

export type RegistryInput = {
  reports: AgentReport[];
  saved: SavedProfile[];
  custom: CustomAgent[];
};

export function buildRegistry({ reports, saved, custom }: RegistryInput): RegistryEntry[] {
  const catalog = listAgentCatalog();
  const savedById = new Map(saved.map((profile) => [profile.id, profile]));
  const entries: RegistryEntry[] = [];

  for (const report of reports) {
    const id = report.identity.id;
    const profile = savedById.get(id);
    entries.push({
      id,
      name: report.identity.name,
      role: report.identity.role,
      kind: "seat",
      status: "runtime",
      authority: report.authority,
      humanCounterpart: report.humanCounterpart || NOT_CONFIGURED,
      implementation: "TypeScript deterministic agent",
      source: SEAT_FILE[id] ?? "Not configured",
      inputs: report.inputs.length > 0 ? report.inputs : [NOT_CONFIGURED],
      outputs: SEAT_OUTPUTS,
      lastModified: profile?.updatedAt ?? null,
      customized: profile !== undefined,
      lastRun: LAST_RUN_RUNTIME,
      enabled: true,
    });
  }

  const orchestrator = catalog.find((entry) => entry.id === "orchestrator");
  entries.push({
    id: "orchestrator",
    name: "Orchestrator",
    role: "Coordinates, no veto",
    kind: "orchestrator",
    status: "runtime",
    authority: "coordinates",
    humanCounterpart: orchestrator?.humanOwner || NOT_CONFIGURED,
    implementation: "Synchronous function orchestrate(), no agent calls",
    source: "lib/orchestrate.ts",
    inputs: ["Scenario seed", "Five seat reports"],
    outputs: ["Predefined options", "Conflict list", "Ranked option when a rule allows it"],
    lastModified: null,
    customized: false,
    lastRun: LAST_RUN_RUNTIME,
    enabled: true,
  });

  for (const entry of catalog) {
    if (entry.status !== "specified") continue;
    entries.push({
      id: entry.id,
      name: entry.name,
      role: entry.objective || "Declared in the agent system file",
      kind: "declared",
      status: "declared",
      authority: entry.authority,
      humanCounterpart: entry.humanOwner || NOT_CONFIGURED,
      implementation: "Not implemented in current runtime",
      source: "disruption_agent_system_v2.json",
      inputs: entry.inputs.length > 0 ? entry.inputs.map((input) => input.source) : [NOT_CONFIGURED],
      outputs: entry.actions.length > 0 ? entry.actions.map((action) => action.name) : [NOT_CONFIGURED],
      lastModified: null,
      customized: false,
      lastRun: LAST_RUN_NEVER,
      enabled: false,
    });
  }

  for (const agent of custom) {
    entries.push({
      id: agent.id,
      name: agent.name,
      role: agent.role,
      kind: "custom",
      status: "custom",
      authority: agent.authority,
      humanCounterpart: agent.humanCounterpart || NOT_CONFIGURED,
      implementation: "Console declaration only. No runtime code is attached.",
      source: "Console database (custom_agent)",
      inputs: [NOT_CONFIGURED],
      outputs: [NOT_CONFIGURED],
      lastModified: agent.updatedAt,
      customized: true,
      lastRun: LAST_RUN_NEVER,
      enabled: agent.enabled,
    });
  }

  return entries;
}

export function statusLabel(entry: RegistryEntry): string {
  if (entry.status === "runtime") return "Runtime";
  if (entry.status === "declared") return "Declared";
  return entry.enabled ? "Declared on console" : "Declared on console (off)";
}
