import spec from "../../disruption_agent_system_v2.json";
import type { Role } from "./types";

export interface RawAgent {
  id: string;
  name: string;
  objective: string;
  authority: string;
  human_owner: string;
  mirror_human_department: string;
}

/** Source of truth for agent identity, objective and human owner: disruption_agent_system_v2.json. */
export const SPEC_AGENTS: RawAgent[] = spec.disruption_agent_system.agents as RawAgent[];

export const AGENT_ORDER = [
  "orchestrator_agent",
  "weather_atc_feed",
  "dispatch_occ_subagent",
  "crew_scheduling_agent",
  "maintenance_agent",
  "safety_agent",
  "customer_service_agent",
  "finance_agent",
] as const;

/** Spanish display names. Dispatch is a subagent of sw_operations_agent in the JSON. */
export const AGENT_LABEL: Record<string, string> = {
  orchestrator_agent: "Orquestador",
  weather_atc_feed: "Clima / ATC",
  dispatch_occ_subagent: "Despacho OCC",
  crew_scheduling_agent: "Tripulación",
  maintenance_agent: "Mantenimiento",
  safety_agent: "Seguridad",
  customer_service_agent: "Atención a clientes",
  finance_agent: "Finanzas",
  legal_agent: "Legal / cumplimiento",
  airport_logistics_agent: "Logística de aeropuerto",
  network_planning_agent: "Planificación de red",
  communications_agent: "Comunicaciones",
  sw_operations_agent: "Operaciones (padre)",
};

/** The human role each agent works for in this prototype. */
export const AGENT_OWNER_ROLE: Record<string, Role> = {
  orchestrator_agent: "admin",
  weather_atc_feed: "poo",
  dispatch_occ_subagent: "poo",
  crew_scheduling_agent: "poo",
  maintenance_agent: "maintenance",
  safety_agent: "admin",
  customer_service_agent: "poo",
  finance_agent: "admin",
  legal_agent: "admin",
  airport_logistics_agent: "poo",
  network_planning_agent: "poo",
  communications_agent: "poo",
  sw_operations_agent: "poo",
};

export function specAgent(id: string): RawAgent | undefined {
  return SPEC_AGENTS.find((a) => a.id === id);
}

export function agentLabel(id: string): string {
  return AGENT_LABEL[id] ?? specAgent(id)?.name ?? id;
}
