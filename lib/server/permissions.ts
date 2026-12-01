/**
 * Every access rule of the backoffice. Pure functions, used by pages, server
 * actions and the report.
 */
import { getAgent } from "../engine/catalog";
import type { AgentId, DepartmentId } from "../engine/types";

export type Level = "admin" | "manager" | "viewer";

export const LEVEL_LABEL: Record<Level, string> = { admin: "Administrator", manager: "Manager", viewer: "Viewer" };

export interface Actor {
  id: string;
  name: string;
  departmentId: DepartmentId;
  level: Level;
}

export const PERMISSIONS = [
  { id: "suggestions.decide", label: "Accept or reject suggestions", help: "Only for the user's own department.", viewer: false },
  { id: "suggestions.escalate", label: "Escalate suggestions to the admin", help: "Only for the user's own department.", viewer: false },
  { id: "agents.configure", label: "Configure own agent", help: "Thresholds, autonomy, channels and connections of the department's agent.", viewer: false },
  { id: "connections.test", label: "Test connections", help: "Run the connection test for the department's apps.", viewer: true },
  { id: "aircraft.release", label: "Clear aircraft for departure", help: "Applies to Maintenance only.", viewer: false },
  { id: "report.download", label: "Download reports", help: "Download the department report.", viewer: true },
] as const;

export type Permission = (typeof PERMISSIONS)[number]["id"];

export type PermissionMatrix = Record<"manager" | "viewer", Permission[]>;

export function defaultMatrix(): PermissionMatrix {
  return {
    manager: ["suggestions.decide", "suggestions.escalate", "connections.test", "aircraft.release", "report.download"],
    viewer: ["report.download"],
  };
}

export function validateMatrix(matrix: PermissionMatrix): string | null {
  for (const level of ["manager", "viewer"] as const) {
    for (const id of matrix[level]) {
      const permission = PERMISSIONS.find((p) => p.id === id);
      if (!permission) return "Unknown permission.";
      if (level === "viewer" && !permission.viewer) return `Viewers are read-only and cannot be given "${permission.label}".`;
    }
  }
  return null;
}

export const isAdmin = (actor: Actor): boolean => actor.level === "admin";

export function has(actor: Actor, matrix: PermissionMatrix, permission: Permission): boolean {
  return actor.level === "admin" || matrix[actor.level].includes(permission);
}

export function canSee(actor: Actor, visibleTo: DepartmentId[]): boolean {
  return isAdmin(actor) || visibleTo.includes(actor.departmentId);
}

interface DecisionAccess {
  pending: boolean;
  approver: DepartmentId;
  escalation: unknown | null;
}

/** Once escalated, only an administrator can decide. */
export function canDecide(actor: Actor, matrix: PermissionMatrix, d: DecisionAccess): boolean {
  if (!d.pending) return false;
  if (isAdmin(actor)) return true;
  return !d.escalation && d.approver === actor.departmentId && has(actor, matrix, "suggestions.decide");
}

export function canEscalate(actor: Actor, matrix: PermissionMatrix, d: DecisionAccess): boolean {
  return (
    !isAdmin(actor) &&
    d.pending &&
    !d.escalation &&
    d.approver === actor.departmentId &&
    has(actor, matrix, "suggestions.escalate")
  );
}

/** What this person may do with a pending suggestion of their department, as words. null when read-only. */
export function suggestionActions(actor: Actor, matrix: PermissionMatrix): string | null {
  if (isAdmin(actor)) return "accept or reject";
  const decides = has(actor, matrix, "suggestions.decide");
  const escalates = has(actor, matrix, "suggestions.escalate");
  if (decides) return escalates ? "accept, reject or escalate" : "accept or reject";
  return escalates ? "escalate" : null;
}

export const canReleaseBlock = (actor: Actor): boolean => isAdmin(actor);

export function canClearAircraft(actor: Actor, matrix: PermissionMatrix): boolean {
  return isAdmin(actor) || (actor.departmentId === "maintenance" && has(actor, matrix, "aircraft.release"));
}

export function canViewAgent(actor: Actor, agentId: AgentId): boolean {
  return isAdmin(actor) || getAgent(agentId).departmentId === actor.departmentId;
}

export function canConfigureAgent(actor: Actor, matrix: PermissionMatrix, agentId: AgentId): boolean {
  return canViewAgent(actor, agentId) && has(actor, matrix, "agents.configure");
}

export function canTestApp(actor: Actor, matrix: PermissionMatrix, agentId: AgentId): boolean {
  return canViewAgent(actor, agentId) && has(actor, matrix, "connections.test");
}
