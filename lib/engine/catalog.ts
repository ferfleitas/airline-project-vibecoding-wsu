/**
 * Departments, agents, connected apps and channels.
 * Source of truth: disruption_agent_system_v2.json.
 */
import spec from "../../disruption_agent_system_v2.json";
import type { AgentId, Autonomy, DepartmentId } from "./types";

export interface Department {
  id: DepartmentId;
  name: string;
  agentId: AgentId;
}

export const DEPARTMENTS: Department[] = [
  { id: "coo", name: "COO / Admin", agentId: "orchestrator_agent" },
  { id: "operations", name: "Operations", agentId: "sw_operations_agent" },
  { id: "crew", name: "Crew Scheduling", agentId: "crew_scheduling_agent" },
  { id: "maintenance", name: "Maintenance", agentId: "maintenance_agent" },
  { id: "safety", name: "Safety", agentId: "safety_agent" },
  { id: "legal", name: "Legal", agentId: "legal_agent" },
  { id: "customer", name: "Customer Service", agentId: "customer_service_agent" },
  { id: "finance", name: "Finance", agentId: "finance_agent" },
  { id: "weather", name: "Weather / ATC", agentId: "weather_atc_feed" },
  { id: "logistics", name: "Airport Logistics", agentId: "airport_logistics_agent" },
  { id: "network", name: "Network Planning", agentId: "network_planning_agent" },
  { id: "comms", name: "Communications", agentId: "communications_agent" },
];

export interface ActionInfo {
  name: string;
  label: string;
  /** Default after the project's recommend-only rule is applied. */
  autonomy: Autonomy;
  locked: boolean;
  lockReason: string | null;
}

export interface AppInfo {
  id: string;
  agentId: AgentId;
  name: string;
  defaultMaxAgeMin: number;
}

export interface ChannelInfo {
  id: string;
  label: string;
  /** The dashboard and decision queue cannot be turned off. */
  locked: boolean;
}

export interface SubagentInfo {
  name: string;
  objective: string;
  built: boolean;
}

export interface AgentInfo {
  id: AgentId;
  departmentId: DepartmentId;
  name: string;
  objective: string;
  humanOwner: string;
  mirrors: string;
  /** Can block a recommendation; only a human releases it (rule G3). */
  hardBlock: boolean;
  triggers: string[];
  tools: string[];
  forbidden: string[];
  hardRules: string[];
  inputs: string[];
  failureMode: string;
  timeBudgetSec: number;
  metrics: string[];
  regulatoryRules: string[];
  escalationMatrix: [string, string][];
  actions: ActionInfo[];
  apps: AppInfo[];
  channels: ChannelInfo[];
  subagents: SubagentInfo[];
}

interface RawAction {
  name: string;
  autonomy: string;
}

interface RawSubagent {
  id: string;
  mirror?: string;
  objective?: string;
  triggers?: string[];
  tools?: string[];
  actions?: RawAction[];
}

interface RawAgent {
  id: string;
  name: string;
  objective: string;
  human_owner: string;
  mirror_human_department: string;
  triggers?: string[];
  tools?: string[];
  forbidden?: string[];
  hard_rules?: string[];
  inputs?: (string | { source: string; max_age_min?: number | string })[];
  failure_mode?: string;
  time_budget_sec?: number;
  metrics?: string[];
  regulatory_rules?: string[];
  escalation_matrix?: Record<string, string>;
  actions?: RawAction[];
  subagents?: RawSubagent[];
  communication_channels?: {
    agent_to_human?: { approved_channels?: string[] };
    external_integrations?: { adapters?: string[] };
  };
}

const RAW = spec.disruption_agent_system.agents as unknown as RawAgent[];

/** Actions that commit something outside the system. Under recommend-only mode a person must approve them. */
const EXTERNAL_ACTIONS = new Set([
  "hold_crew_hotel_rooms",
  "hold_hotel_rooms_preventively",
  "issue_standard_meal_vouchers",
  "send_pre_approved_traveler_update",
  "publish_pre_approved_template",
  "notify_station_of_incoming_flight",
]);

const WORDS: Record<string, string> = { api: "API", db: "database", faa: "FAA", mel: "MEL", ecfr: "eCFR", sms: "SMS", pr: "PR", occ: "OCC" };

export function humanize(key: string): string {
  const text = key
    .replace(/_/g, " ")
    .split(" ")
    .map((w) => WORDS[w] ?? w)
    .join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function actionInfo(raw: RawAction): ActionInfo | null {
  if (raw.autonomy === "forbidden") return null;
  let autonomy = raw.autonomy as Autonomy;
  let locked = false;
  let lockReason: string | null = null;
  if (EXTERNAL_ACTIONS.has(raw.name) && autonomy === "ai_executes") {
    autonomy = "ai_recommends";
    lockReason = "Raised by recommend-only mode: external actions need a person.";
  }
  if (raw.name.startsWith("block_")) {
    locked = true;
    lockReason = "Hard blocks are automatic (rule G3).";
  } else if (autonomy === "human_decides") {
    locked = true;
    lockReason = "Already the strictest level (rule G1).";
  }
  return { name: raw.name, label: humanize(raw.name), autonomy, locked, lockReason };
}

/** Connections for agents whose spec entry lists no external adapter. */
const INTERNAL_APPS: Partial<Record<AgentId, string[]>> = {
  orchestrator_agent: ["shared_state_whiteboard", "event_bus"],
};

function buildAgent(dept: Department): AgentInfo {
  const raw = RAW.find((a) => a.id === dept.agentId);
  if (!raw) throw new Error(`Agent ${dept.agentId} is missing from the spec`);
  const subs = (raw.subagents ?? []).filter((s) => s.objective);
  const active = subs.filter((s) => s.id === "dispatch_occ_subagent");
  const actions = [...(raw.actions ?? []), ...active.flatMap((s) => s.actions ?? [])]
    .map(actionInfo)
    .filter((a): a is ActionInfo => a !== null);
  const rawInputs = raw.inputs ?? [];
  const firstAge = rawInputs.map((i) => (typeof i === "string" ? null : i.max_age_min)).find((a) => typeof a === "number");
  const external = raw.communication_channels?.external_integrations?.adapters ?? [];
  const adapters = external.length ? external : (INTERNAL_APPS[dept.agentId] ?? []);
  const channels = raw.communication_channels?.agent_to_human?.approved_channels ?? [];

  return {
    id: dept.agentId,
    departmentId: dept.id,
    name: raw.name,
    objective: raw.objective,
    humanOwner: raw.human_owner,
    mirrors: raw.mirror_human_department,
    hardBlock: ["safety_agent", "legal_agent", "maintenance_agent", "crew_scheduling_agent"].includes(dept.agentId),
    triggers: [...(raw.triggers ?? []), ...active.flatMap((s) => s.triggers ?? [])],
    tools: [...(raw.tools ?? []), ...active.flatMap((s) => s.tools ?? [])],
    forbidden: raw.forbidden ?? [],
    hardRules: raw.hard_rules ?? [],
    inputs: rawInputs.map((i) => (typeof i === "string" ? i : i.source)),
    failureMode: raw.failure_mode ?? "",
    timeBudgetSec: raw.time_budget_sec ?? 60,
    metrics: raw.metrics ?? [],
    regulatoryRules: raw.regulatory_rules ?? [],
    escalationMatrix: Object.entries(raw.escalation_matrix ?? {}),
    actions,
    apps: adapters.map((key) => ({
      id: `${dept.agentId}.${key}`,
      agentId: dept.agentId,
      name: humanize(key),
      defaultMaxAgeMin: typeof firstAge === "number" ? firstAge : 60,
    })),
    channels: channels.map((id) => ({ id, label: humanize(id), locked: /dashboard|decision_queue/.test(id) })),
    subagents: subs.map((s) => ({
      name: s.mirror ?? humanize(s.id),
      objective: s.objective ?? "",
      built: s.id === "dispatch_occ_subagent",
    })),
  };
}

export const AGENTS: AgentInfo[] = DEPARTMENTS.map(buildAgent);
export const APPS: AppInfo[] = AGENTS.flatMap((a) => a.apps);

const AGENT_BY_ID = new Map(AGENTS.map((a) => [a.id, a]));

export function getAgent(id: AgentId): AgentInfo {
  const agent = AGENT_BY_ID.get(id);
  if (!agent) throw new Error(`Unknown agent ${id}`);
  return agent;
}

export function findAgent(id: string): AgentInfo | undefined {
  return AGENT_BY_ID.get(id as AgentId);
}

const SHORT_NAME: Record<AgentId, string> = {
  orchestrator_agent: "Orchestrator",
  sw_operations_agent: "Operations / Dispatch",
  crew_scheduling_agent: "Crew",
  maintenance_agent: "Maintenance",
  safety_agent: "Safety",
  legal_agent: "Legal",
  customer_service_agent: "Customer Service",
  finance_agent: "Finance",
  weather_atc_feed: "Weather / ATC",
  airport_logistics_agent: "Airport Logistics",
  network_planning_agent: "Network Planning",
  communications_agent: "Communications",
};

export function agentName(id: AgentId): string {
  return SHORT_NAME[id] ?? id;
}

export function departmentName(id: DepartmentId): string {
  return DEPARTMENTS.find((d) => d.id === id)?.name ?? id;
}

export function isDepartmentId(value: string): value is DepartmentId {
  return DEPARTMENTS.some((d) => d.id === value);
}
