import agentSystemFile from "@/disruption_agent_system_v2.json";
import type { Authority } from "@/lib/contract";

/** Specified in the agent system file and not executed on this snapshot. */
const NOT_BUILT = [
  "safety_agent",
  "legal_agent",
  "finance_agent",
  "airport_logistics_agent",
  "network_planning_agent",
  "communications_agent",
  "in_flight_ops_subagent",
  "ground_ops_subagent",
] as const;

/** File ids that correspond to a node on the agent graph. */
const FILE_NODE: Record<string, string> = {
  weather_atc_feed: "weather-atc",
  dispatch_occ_subagent: "dispatch",
  crew_scheduling_agent: "crew",
  customer_service_agent: "passenger",
  maintenance_agent: "maintenance",
  orchestrator_agent: "orchestrator",
  safety_agent: "safety_agent",
  legal_agent: "legal_agent",
  finance_agent: "finance_agent",
  airport_logistics_agent: "airport_logistics_agent",
  network_planning_agent: "network_planning_agent",
  communications_agent: "communications_agent",
  in_flight_ops_subagent: "in_flight_ops_subagent",
  ground_ops_subagent: "ground_ops_subagent",
};

export type SpecifiedAgent = {
  id: string;
  name: string;
  objective: string;
  authority: Authority | null;
};

export type SpecifiedEdge = {
  from: string;
  to: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function authorityOf(value: unknown): Authority | null {
  if (value === "event_producer" || value === "hard_block" || value === "soft_recommend" || value === "coordinates" || value === "human_decides") {
    return value;
  }
  return null;
}

function systemRoot(): Record<string, unknown> {
  if (!isRecord(agentSystemFile)) throw new Error("Agent system file is not an object");
  const root = agentSystemFile.disruption_agent_system;
  if (!isRecord(root)) throw new Error("disruption_agent_system is missing");
  return root;
}

function catalog(): Map<string, SpecifiedAgent> {
  const agents = systemRoot().agents;
  if (!Array.isArray(agents)) throw new Error("agents must be a list");
  const found = new Map<string, SpecifiedAgent>();
  for (const entry of agents) {
    if (!isRecord(entry) || typeof entry.id !== "string") continue;
    found.set(entry.id, {
      id: entry.id,
      name: text(entry.name) || text(entry.mirror) || entry.id,
      objective: text(entry.objective),
      authority: authorityOf(entry.authority),
    });
    if (!Array.isArray(entry.subagents)) continue;
    for (const sub of entry.subagents) {
      if (!isRecord(sub) || typeof sub.id !== "string") continue;
      found.set(sub.id, {
        id: sub.id,
        name: text(sub.name) || text(sub.mirror) || sub.id,
        objective: text(sub.objective),
        authority: authorityOf(sub.authority),
      });
    }
  }
  return found;
}

export function listSpecifiedAgents(): SpecifiedAgent[] {
  const found = catalog();
  return NOT_BUILT.map((id) => {
    const agent = found.get(id);
    if (!agent) throw new Error(`${id} is not in the agent system file`);
    return agent;
  });
}

export function specifiedEdges(): SpecifiedEdge[] {
  const cases = systemRoot().communication_use_cases;
  if (!Array.isArray(cases)) return [];
  const seen = new Set<string>();
  const edges: SpecifiedEdge[] = [];
  for (const item of cases) {
    if (!isRecord(item) || typeof item.source !== "string" || !Array.isArray(item.destination)) continue;
    const from = FILE_NODE[item.source];
    if (!from) continue;
    for (const destination of item.destination) {
      if (typeof destination !== "string") continue;
      const to = FILE_NODE[destination];
      if (!to || to === from) continue;
      const key = `${from}->${to}`;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({ from, to });
    }
  }
  return edges;
}

export function strictRecommendOnly(): boolean {
  const policy = systemRoot().project_strict_recommend_only;
  return isRecord(policy) && policy.enabled === true;
}
