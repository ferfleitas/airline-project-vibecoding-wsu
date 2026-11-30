export type Role = "admin" | "poo" | "maintenance";

export type Severity = "critica" | "alta" | "media";

/** Verdict of one agent on one option. Mirrors the regulatory states in regulatory_rules_v1.json. */
export type Verdict = "OK" | "RIESGO" | "NO_VIABLE" | "DESCONOCIDO";

/** Autonomy tiers from disruption_agent_system_v2.json (autonomy_tiers). */
export type Autonomy = "human_decides" | "ai_recommends" | "ai_executes";

export interface Check {
  agentId: string;
  verdict: Verdict;
  note: string;
}

export interface Option {
  id: string;
  label: string;
  description: string;
  /** Airborne minutes to the station (exercise assumption). null when not applicable. */
  flightMinutes: number | null;
  /** Fuel margin in minutes after reaching the option. Negative means not reachable. */
  fuelMarginMin: number | null;
  checks: Check[];
  /** Hard block raised by safety, crew or maintenance. Only a human can release it. */
  blocked: boolean;
  blockedBy: string[];
  blockReason: string | null;
  cost: string;
  score: number;
}

export interface Decision {
  id: string;
  title: string;
  subject: string;
  agentId: string;
  autonomy: Autonomy;
  /** Role that must decide. Admin (gerente) can decide anything. */
  approverRole: Role;
  summary: string;
  options: Option[];
  recommendedOptionId: string | null;
  confidence: number;
  /** Set when the orchestrator escalates to a human (for example confidence < 0.7). */
  escalationReason: string | null;
  assumptions: string[];
  deadline: string | null;
  visibleTo: Role[];
}

export interface Issue {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
  agentId: string;
  /** Possible solution offered by the agent. */
  suggestion: string;
  visibleTo: Role[];
  notifyRoles: Role[];
  decisionId: string | null;
}

export interface AircraftFlag {
  aircraftId: string;
  type: string;
  deadline: string;
  recoveryPriority: string;
  /** Deadline falls inside the current operating day. Blocks departure until inspection. */
  blocked: boolean;
}

export interface ExecutedAction {
  id: string;
  agentId: string;
  at: string;
  action: string;
  reversible: boolean;
  visibleTo: Role[];
}

export interface Indicator {
  label: string;
  value: string;
}

export interface ConflictRow {
  topic: string;
  readings: { source: string; value: string }[];
}

export interface Scenario {
  id: string;
  title: string;
  clock: string;
  summary: string;
  issues: Issue[];
  decisions: Decision[];
  aircraft: AircraftFlag[];
  executed: ExecutedAction[];
  indicators: Indicator[];
  conflicts: ConflictRow[];
}
