import type { MockState, Permission, Role } from "@/lib/mock/types";

/**
 * Permission checks. This is the one place that decides what a role may do.
 * The API guard (lib/auth/guard.ts) and the UI both read from here, so swapping
 * in real RBAC later means replacing the rolePermissions source, not the callers.
 */

export const ADMIN_DEPARTMENT = "all";

export function permissionsFor(state: MockState, role: Role): Permission[] {
  return state.rolePermissions[role] ?? [];
}

export function hasPermission(permissions: readonly Permission[], permission: Permission): boolean {
  return permissions.includes(permission);
}

/** True when the user may act on data owned by `departmentId`. Admins act everywhere. */
export function inDepartmentScope(
  session: { departmentId: string; permissions: readonly Permission[] },
  departmentId: string,
): boolean {
  if (hasPermission(session.permissions, "agent:manage-all")) return true;
  return session.departmentId === departmentId;
}
