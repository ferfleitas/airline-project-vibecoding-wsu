export type DepartmentId =
  | "coo"
  | "operations"
  | "crew"
  | "maintenance"
  | "safety"
  | "legal"
  | "customer"
  | "finance"
  | "weather"
  | "logistics"
  | "network"
  | "comms";

export type AgentId =
  | "orchestrator_agent"
  | "sw_operations_agent"
  | "crew_scheduling_agent"
  | "maintenance_agent"
  | "safety_agent"
  | "legal_agent"
  | "customer_service_agent"
  | "finance_agent"
  | "weather_atc_feed"
  | "airport_logistics_agent"
  | "network_planning_agent"
  | "communications_agent";

export type Severity = "critical" | "high" | "medium";

/** Alert priority from the spec's escalation matrix. */
export type Priority = "P0" | "P1" | "P2" | "P3";

/** Verdict of one agent on one option. Mirrors the regulatory states in regulatory_rules_v1.json. */
export type Verdict = "ok" | "risk" | "not_viable" | "unknown";

/** Autonomy tiers from disruption_agent_system_v2.json (autonomy_tiers). */
export type Autonomy = "ai_executes" | "ai_recommends" | "human_decides";

export type AgentStatus = "online" | "degraded" | "offline" | "disabled";

export interface Check {
  agentId: AgentId;
  verdict: Verdict;
  note: string;
}

/** An option as one agent module proposes it, before blocks and scores are applied. */
export interface OptionDraft {
  id: string;
  label: string;
  description: string;
  /** Airborne minutes to the station (exercise assumption). null when not applicable. */
  flightMinutes: number | null;
  /** Fuel margin in minutes after reaching the option. Negative means not reachable. */
  fuelMarginMin: number | null;
  checks: Check[];
  cost: string;
}

export interface Option extends OptionDraft {
  /** Hard block. Only a human can release it. */
  blocked: boolean;
  blockedBy: AgentId[];
  blockReason: string | null;
  score: number;
}

export interface DecisionDraft {
  id: string;
  title: string;
  subject: string;
  agentId: AgentId;
  /** Spec action that produces this suggestion. Its autonomy setting applies. */
  action: string;
  /** Floor for this suggestion, even when the action setting is looser. */
  minAutonomy?: Autonomy;
  /** Department that decides unless an autonomy setting moves it to the COO. */
  approver: DepartmentId;
  summary: string;
  options: OptionDraft[];
  /** Human-only items: the orchestrator lists options but does not pick one. */
  noRecommendation?: boolean;
  assumptions: string[];
  visibleTo: DepartmentId[];
}

export interface Decision extends Omit<DecisionDraft, "options" | "minAutonomy" | "noRecommendation"> {
  autonomy: Autonomy;
  options: Option[];
  recommendedOptionId: string | null;
  confidence: number;
  escalationReason: string | null;
  deadline: string | null;
  /** Minutes after the scenario start at which the deadline falls. */
  deadlineMinutes: number | null;
  /** A recommendation exists but its confidence is under the threshold. */
  lowConfidence: boolean;
}

export interface Issue {
  id: string;
  severity: Severity;
  priority: Priority;
  title: string;
  detail: string;
  agentId: AgentId;
  /** Possible solution offered by the agent. */
  suggestion: string;
  visibleTo: DepartmentId[];
  decisionId: string | null;
}

export interface AircraftFlag {
  aircraftId: string;
  type: string;
  deadline: string;
  recoveryPriority: string;
  /** Next departure blocked until a human clears the aircraft. */
  blocked: boolean;
  blockReason: string | null;
}

export interface ActivityDraft {
  id: string;
  agentId: AgentId;
  action: string;
  at: string;
  description: string;
  reversible: boolean;
  visibleTo: DepartmentId[];
}

export interface Activity extends ActivityDraft {
  /** True when settings require a person to approve this action before it runs. */
  held: boolean;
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
  orchestratorOnline: boolean;
  issues: Issue[];
  decisions: Decision[];
  aircraft: AircraftFlag[];
  activity: Activity[];
  indicators: Indicator[];
  conflicts: ConflictRow[];
}
