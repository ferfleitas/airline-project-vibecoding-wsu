import type { AgentConfig, Department, FlightRef, MockAgent, MockUser, Permission, Role, Scenario } from "@/lib/mock/types";

/** SIMULATED. Mock users, departments, agents, and roles. Edit here or at runtime from Users & Roles. */

export const USERS: MockUser[] = [
  { id: "alex-morgan", name: "Alex Morgan", email: "alex.morgan@wsu.example", title: "Operations Manager", role: "operations", departmentId: "operations", active: true },
  { id: "sarah-johnson", name: "Sarah Johnson", email: "sarah.johnson@wsu.example", title: "Crew Coordinator", role: "crew", departmentId: "crew", active: true },
  { id: "michael-brown", name: "Michael Brown", email: "michael.brown@wsu.example", title: "Passenger Experience Manager", role: "passenger", departmentId: "passenger", active: true },
  { id: "dana-ruiz", name: "Dana Ruiz", email: "dana.ruiz@wsu.example", title: "Maintenance Controller", role: "maintenance", departmentId: "maintenance", active: true },
  { id: "system-admin", name: "System Administrator", email: "admin@wsu.example", title: "Airline AI Administrator", role: "admin", departmentId: "all", active: true },
];

export const DEPARTMENTS: Department[] = [
  { id: "operations", name: "Operations", description: "Dispatch and operational disruption decisions", agentId: "dispatch", active: true },
  { id: "crew", name: "Crew", description: "Crew availability, duty and rest constraints", agentId: "crew", active: true },
  { id: "passenger", name: "Passenger Experience", description: "Passenger impact, rebooking and care", agentId: "passenger", active: true },
  { id: "maintenance", name: "Maintenance", description: "Aircraft airworthiness and maintenance-critical items", agentId: "maintenance", active: true },
];

const CONFIG: AgentConfig = {
  aggressiveness: 3,
  alertSensitivity: "Medium",
  requireHumanApproval: true,
  autoEscalateCritical: true,
  maxPriority: "Critical",
  notifications: { Critical: true, High: true, Medium: true, Low: false },
};

export const AGENTS: MockAgent[] = [
  {
    id: "dispatch",
    name: "Dispatch & Operations Agent",
    departmentId: "operations",
    description: "Analyses operational disruptions: aircraft assignment, fuel and alternate constraints, diversion and schedule impact.",
    status: "active",
    config: { ...CONFIG },
    version: 1,
    updatedAt: "2026-11-25T15:40:00Z",
  },
  {
    id: "crew",
    name: "Crew Management Agent",
    departmentId: "crew",
    description: "Checks crew availability, duty and rest limits, and proposes replacements for disrupted pairings.",
    status: "active",
    config: { ...CONFIG, alertSensitivity: "High", maxPriority: "Critical" },
    version: 1,
    updatedAt: "2026-11-25T15:40:00Z",
  },
  {
    id: "passenger",
    name: "Passenger Experience Agent",
    departmentId: "passenger",
    description: "Estimates passenger impact, proposes rebooking order, and recommends care and communication actions.",
    status: "active",
    config: { ...CONFIG, maxPriority: "High" },
    version: 1,
    updatedAt: "2026-11-25T15:40:00Z",
  },
  {
    id: "maintenance",
    name: "Maintenance Agent",
    departmentId: "maintenance",
    description: "Flags maintenance-critical aircraft and deferred items that block a replacement or departure.",
    status: "active",
    config: { ...CONFIG, autoEscalateCritical: false },
    version: 1,
    updatedAt: "2026-11-25T15:40:00Z",
  },
];

const ALL: Permission[] = [
  "agent:view", "agent:configure", "agent:manage-all", "agent:status",
  "recommendation:view", "decision:view", "decision:approve", "decision:reject", "decision:escalate", "decision:delegate",
  "incident:view", "activity:view", "desk:view", "orchestration:view", "executions:view", "audit:view",
  "scenario:manage", "users:manage", "roles:manage", "departments:manage", "settings:manage",
];

const DEPARTMENT_ROLE: Permission[] = [
  "agent:view", "agent:configure",
  "recommendation:view", "decision:view", "decision:approve", "decision:reject", "decision:escalate", "decision:delegate",
  "incident:view", "activity:view",
];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  operations: [...DEPARTMENT_ROLE, "desk:view"],
  crew: [...DEPARTMENT_ROLE],
  passenger: [...DEPARTMENT_ROLE],
  maintenance: [...DEPARTMENT_ROLE],
  admin: ALL,
};

export const FLIGHTS: FlightRef[] = [
  { id: "WSU-214", tail: "N214WS", route: "MCI–DEN", passengers: 168 },
  { id: "WSU-318", tail: "N318WS", route: "MCI–LAS", passengers: 151 },
  { id: "WSU-502", tail: "N502WS", route: "MCI–MDW", passengers: 176 },
];

export const BASELINE_SCENARIO: Scenario = {
  presetId: "normal",
  name: "Normal operations",
  flight: "WSU-214",
  severity: "Low",
  weather: "Normal",
  aircraft: "Available",
  crew: "Available",
  passengerImpact: "Low",
  maintenanceIssue: false,
  appliedAt: "2026-11-25T12:00:00Z",
};
