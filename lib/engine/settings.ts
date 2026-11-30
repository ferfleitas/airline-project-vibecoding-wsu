/**
 * Everything an administrator can change, with defaults, allowed ranges and locks.
 *
 * Provenance: "source" values come from the exercise files, "assumption" values
 * are exercise parameters, "policy" values are choices of this backoffice.
 * Only overrides are stored; defaults always come from this file and the spec.
 */
import { AGENTS, APPS, getAgent, type ActionInfo } from "./catalog";
import type { AgentId, Autonomy } from "./types";

export type Provenance = "source" | "assumption" | "policy";

export interface ParamDef {
  key: string;
  agentId: AgentId;
  label: string;
  help: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  default: number;
  provenance: Provenance;
}

export interface AlternateField {
  code: string;
  name: string;
  /** Assumption: rough airborne minutes from a late MCI arrival position. */
  minutes: number;
  group: "nearby" | "network";
  /** Source: the keynote calls these "stronger stations". */
  strongStation: boolean;
}

export const ALTERNATES: AlternateField[] = [
  { code: "OMA", name: "Omaha", minutes: 32, group: "nearby", strongStation: false },
  { code: "ICT", name: "Wichita", minutes: 36, group: "nearby", strongStation: false },
  { code: "DSM", name: "Des Moines", minutes: 40, group: "nearby", strongStation: false },
  { code: "TUL", name: "Tulsa", minutes: 44, group: "nearby", strongStation: false },
  { code: "STL", name: "St. Louis", minutes: 50, group: "nearby", strongStation: false },
  { code: "MDW", name: "Chicago Midway", minutes: 75, group: "network", strongStation: true },
  { code: "DAL", name: "Dallas Love", minutes: 80, group: "network", strongStation: true },
  { code: "DEN", name: "Denver", minutes: 95, group: "network", strongStation: true },
  { code: "BWI", name: "Baltimore", minutes: 130, group: "network", strongStation: true },
];

function param(
  key: string,
  agentId: AgentId,
  label: string,
  help: string,
  unit: string,
  range: [number, number, number],
  def: number,
  provenance: Provenance,
): ParamDef {
  const [min, max, step] = range;
  return { key, agentId, label, help, unit, min, max, step, default: def, provenance };
}

export const PARAM_DEFS: ParamDef[] = [
  param("confidenceThreshold", "orchestrator_agent", "Escalation confidence threshold", "Suggestions below this confidence are flagged for escalation. Can only be stricter than the spec value of 0.70.", "", [0.7, 0.95, 0.01], 0.7, "source"),
  param("fuelFlexMinutes", "sw_operations_agent", "A31 fuel flexibility", "Hold or diversion fuel declared in the keynote.", "min", [10, 240, 1], 55, "source"),
  param("holdWaitMinutes", "sw_operations_agent", "Hold before executing", "Time spent holding before a decision is carried out.", "min", [0, 120, 1], 20, "assumption"),
  param("groundMinutesAfterDiversion", "sw_operations_agent", "Ground time after diversion", "Time on the ground at the alternate before the crew can reposition.", "min", [0, 240, 5], 60, "assumption"),
  ...ALTERNATES.map((a) =>
    param(`alt_${a.code}`, "sw_operations_agent", `Flight time to ${a.code}`, `Airborne minutes to ${a.name}.`, "min", [15, 240, 1], a.minutes, "assumption"),
  ),
  param("crewDutyMinutes", "crew_scheduling_agent", "A31 crew duty remaining", "Most conservative source value (flight attendants, 3.3 h).", "min", [0, 600, 1], 198, "source"),
  param("crewRiskMarginMinutes", "crew_scheduling_agent", "Crew duty risk margin", "Remaining duty below this value is flagged as a risk.", "min", [30, 240, 5], 60, "assumption"),
  param("fuelRiskMarginMinutes", "safety_agent", "Fuel risk margin", "Fuel margin below this value is flagged as a risk.", "min", [5, 60, 1], 10, "assumption"),
  param("maintenanceBlockDays", "maintenance_agent", "Block window", "Days after today whose maintenance deadlines also block departure. 0 means today only.", "days", [0, 3, 1], 0, "policy"),
  param("hotelHoldRooms", "customer_service_agent", "Preventive hotel hold", "Rooms proposed for a preventive hold for A31.", "rooms", [0, 60, 1], 4, "source"),
  param("spendAlertThreshold", "finance_agent", "Spend alert threshold", "Finance raises a suggestion when estimated hotel exposure passes this amount.", "$", [1000, 1000000, 1000], 100000, "policy"),
  param("maxHotelMiles", "airport_logistics_agent", "Hotel distance limit", "Hotels farther than this from MCI are left out of the shuttle request.", "miles", [1, 40, 1], 10, "policy"),
  param("consolidateP3", "network_planning_agent", "Include normal-priority flights", "1 also lists normal-priority flights as consolidation candidates after low-priority ones. 0 lists only low-priority.", "", [0, 1, 1], 0, "policy"),
  param("messageUpdateMinutes", "communications_agent", "Next update promised after", "Interval written into customer message drafts.", "min", [15, 180, 5], 30, "policy"),
];

export type Params = Record<string, number>;

export interface AgentSettings {
  enabled: boolean;
  /** Admin-triggered simulated outage. */
  outage: boolean;
  timeBudgetSec: number;
  autonomy: Record<string, Autonomy>;
  channels: Record<string, boolean>;
}

export interface AppSettings {
  enabled: boolean;
  /** Simulated failure of the connection. */
  failed: boolean;
  /** Simulated age of the latest data received. */
  dataAgeMin: number;
  maxAgeMin: number;
}

export interface EngineSettings {
  params: Params;
  agents: Record<AgentId, AgentSettings>;
  apps: Record<string, AppSettings>;
}

/** Stored overrides, keyed `param:<key>`, `agent:<agentId>`, `app:<appId>`. */
export type Overrides = Record<string, unknown>;

export const AUTONOMY_RANK: Record<Autonomy, number> = { ai_executes: 0, ai_recommends: 1, human_decides: 2 };

export const AUTONOMY_LABEL: Record<Autonomy, string> = {
  ai_executes: "Agent acts alone",
  ai_recommends: "Agent recommends, person approves",
  human_decides: "Person decides",
};

/** Autonomy can only be made stricter than the spec (rule G1). */
export function allowedAutonomy(action: ActionInfo): Autonomy[] {
  if (action.locked) return [action.autonomy];
  return (Object.keys(AUTONOMY_RANK) as Autonomy[]).filter((a) => AUTONOMY_RANK[a] >= AUTONOMY_RANK[action.autonomy]);
}

export function defaultAgentSettings(agentId: AgentId): AgentSettings {
  const agent = getAgent(agentId);
  return {
    enabled: true,
    outage: false,
    timeBudgetSec: agent.timeBudgetSec,
    autonomy: Object.fromEntries(agent.actions.map((a) => [a.name, a.autonomy])),
    channels: Object.fromEntries(agent.channels.map((c) => [c.id, true])),
  };
}

export function defaultAppSettings(appId: string): AppSettings {
  const app = APPS.find((a) => a.id === appId);
  if (!app) throw new Error(`Unknown app ${appId}`);
  return { enabled: true, failed: false, dataAgeMin: 1, maxAgeMin: app.defaultMaxAgeMin };
}

/** Merge stored overrides on top of the defaults. */
export function resolveSettings(overrides: Overrides = {}): EngineSettings {
  const params: Params = {};
  for (const def of PARAM_DEFS) {
    const value = overrides[`param:${def.key}`];
    params[def.key] = typeof value === "number" ? value : def.default;
  }
  const agents = {} as Record<AgentId, AgentSettings>;
  for (const agent of AGENTS) {
    const base = defaultAgentSettings(agent.id);
    const stored = (overrides[`agent:${agent.id}`] ?? {}) as Partial<AgentSettings>;
    agents[agent.id] = {
      ...base,
      ...stored,
      autonomy: { ...base.autonomy, ...stored.autonomy },
      channels: { ...base.channels, ...stored.channels },
    };
  }
  const apps: Record<string, AppSettings> = {};
  for (const app of APPS) {
    apps[app.id] = { ...defaultAppSettings(app.id), ...((overrides[`app:${app.id}`] ?? {}) as Partial<AppSettings>) };
  }
  return { params, agents, apps };
}

/** Returns an error message, or null when the value is allowed. */
export function validateParam(key: string, value: number, reason: string): string | null {
  const def = PARAM_DEFS.find((d) => d.key === key);
  if (!def) return "Unknown setting.";
  if (!Number.isFinite(value)) return `${def.label}: enter a number.`;
  if (value < def.min || value > def.max) return `${def.label}: allowed range is ${def.min} to ${def.max}.`;
  if (def.step >= 1 && !Number.isInteger(value)) return `${def.label}: enter a whole number.`;
  if (def.provenance === "source" && value !== def.default && !reason.trim()) {
    return `${def.label} comes from the source files. Write a reason to override it.`;
  }
  return null;
}

export function validateAgentSettings(agentId: AgentId, next: AgentSettings): string | null {
  const agent = getAgent(agentId);
  if (!Number.isInteger(next.timeBudgetSec) || next.timeBudgetSec < 5 || next.timeBudgetSec > 600) {
    return "Time budget must be between 5 and 600 seconds.";
  }
  for (const [name, level] of Object.entries(next.autonomy)) {
    const action = agent.actions.find((a) => a.name === name);
    if (!action) return `Unknown action ${name}.`;
    if (!allowedAutonomy(action).includes(level)) {
      return `${action.label}: ${action.lockReason ?? "autonomy can only be made stricter than the spec (rule G1)."}`;
    }
  }
  for (const [id, on] of Object.entries(next.channels)) {
    const channel = agent.channels.find((c) => c.id === id);
    if (!channel) return "Only channels approved in the spec can be used (rule G17).";
    if (channel.locked && !on) return `${channel.label} is the system of record and cannot be turned off.`;
  }
  return null;
}

export function validateAppSettings(next: AppSettings): string | null {
  if (!Number.isInteger(next.maxAgeMin) || next.maxAgeMin < 1 || next.maxAgeMin > 1440) {
    return "Maximum data age must be between 1 and 1440 minutes.";
  }
  if (!Number.isInteger(next.dataAgeMin) || next.dataAgeMin < 0 || next.dataAgeMin > 10000) {
    return "Data age must be between 0 and 10000 minutes.";
  }
  return null;
}

/** Rules that are shown in the admin panel but cannot be edited. */
export const LOCKED_RULES: { rule: string; text: string }[] = [
  { rule: "G1", text: "No irreversible action without human approval. Autonomy can only be made stricter." },
  { rule: "G2", text: "Priority order is fixed: Safety, Legality, Vulnerable passengers, Network recovery, Cost." },
  { rule: "G3", text: "Hard blocks are automatic and only a person can release them." },
  { rule: "G10", text: "The audit log is append-only." },
  { rule: "G12", text: "Unknown is never treated as compliant." },
  { rule: "G13", text: "Regulatory values come from the versioned rules file and are not editable here." },
  { rule: "G17", text: "Only channels approved in the spec. No aircraft or flight instructions by chat, SMS or email." },
  { rule: "Recommend-only", text: "Agents observe, calculate, draft and alert. External commitments need a person." },
];
