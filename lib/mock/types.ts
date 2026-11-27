/**
 * Types for the MOCK backoffice state. Everything here is simulated data that
 * can be edited at runtime from the admin screens. Nothing in this file is a
 * real airline system, identity provider, or model output.
 */

export const ROLES = ["operations", "crew", "passenger", "maintenance", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  "agent:view",
  "agent:configure",
  "agent:manage-all",
  "agent:status",
  "recommendation:view",
  "decision:view",
  "decision:approve",
  "decision:reject",
  "decision:escalate",
  "decision:delegate",
  "incident:view",
  "activity:view",
  "desk:view",
  "orchestration:view",
  "executions:view",
  "audit:view",
  "scenario:manage",
  "users:manage",
  "roles:manage",
  "departments:manage",
  "settings:manage",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const PRIORITIES = ["Critical", "High", "Medium", "Low"] as const;
export type Priority = (typeof PRIORITIES)[number];

export type Severity = "Low" | "Medium" | "High" | "Critical";
export type WeatherLevel = "Normal" | "Marginal" | "Severe";
export type ResourceLevel = "Available" | "Limited" | "Unavailable";
export type ImpactLevel = "Low" | "Medium" | "High";

export type Department = {
  id: string;
  name: string;
  description: string;
  agentId: string;
  active: boolean;
};

export type MockUser = {
  id: string;
  name: string;
  email: string;
  title: string;
  role: Role;
  /** "all" for administrators, otherwise a department id. */
  departmentId: string;
  active: boolean;
};

export type AgentStatus = "active" | "disabled";

/**
 * Configuration values. Each one has an effect in the mock recommendation
 * engine (see lib/mock/recommendations.ts) or is explicitly simulation-only.
 */
export type AgentConfig = {
  /** Simulation only. Displayed, stored, not consumed by any rule. */
  aggressiveness: number;
  /** Consumed: minimum priority that raises an alert. */
  alertSensitivity: "Low" | "Medium" | "High";
  /** Policy, always true. Shown as locked. Recommendations never execute on their own. */
  requireHumanApproval: true;
  /** Consumed: Critical recommendations are routed to the admin escalation queue. */
  autoEscalateCritical: boolean;
  /** Consumed: caps the priority of every generated recommendation. */
  maxPriority: Exclude<Priority, "Low">;
  /** Consumed: which priorities create alerts. */
  notifications: Record<Priority, boolean>;
};

export type MockAgent = {
  id: string;
  name: string;
  departmentId: string;
  description: string;
  status: AgentStatus;
  config: AgentConfig;
  version: number;
  updatedAt: string;
};

export type FlightRef = {
  id: string;
  tail: string;
  route: string;
  passengers: number;
};

export type Scenario = {
  presetId: string;
  name: string;
  flight: string;
  severity: Severity;
  weather: WeatherLevel;
  aircraft: ResourceLevel;
  crew: ResourceLevel;
  passengerImpact: ImpactLevel;
  maintenanceIssue: boolean;
  appliedAt: string;
};

export type DecisionStatus = "pending" | "approved" | "rejected" | "escalated" | "delegated";

/** A human's recorded action on a recommendation. Absence means pending. */
export type DecisionRecord = {
  status: DecisionStatus;
  actorId: string;
  at: string;
  rationale: string;
  delegatedTo?: string;
};

export type ActivityEvent = {
  id: string;
  at: string;
  actorId: string;
  departmentId: string;
  action: string;
  target: string;
  detail: string;
};

export type MockState = {
  version: 1;
  users: MockUser[];
  departments: Department[];
  agents: MockAgent[];
  rolePermissions: Record<Role, Permission[]>;
  scenario: Scenario;
  decisions: Record<string, DecisionRecord>;
  activity: ActivityEvent[];
  flights: FlightRef[];
};
