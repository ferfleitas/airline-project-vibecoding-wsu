import { getSession, type Session } from "@/lib/auth/session";
import { hasPermission, inDepartmentScope } from "@/lib/auth/permissions";
import type { Permission } from "@/lib/mock/types";

type Guarded = { ok: true; session: Session } | { ok: false; response: Response };

function deny(status: number, message: string): Response {
  return Response.json({ error: message }, { status });
}

/**
 * API guard. Checks the permission and, when given, that the data belongs to a
 * department the session may act on. Use in every mutating route.
 */
export async function guardApi(permission: Permission, departmentId?: string): Promise<Guarded> {
  const session = await getSession();
  if (!session) return { ok: false, response: deny(401, "No active demo user") };
  if (!hasPermission(session.permissions, permission)) {
    return { ok: false, response: deny(403, `Your role does not include ${permission}`) };
  }
  if (departmentId !== undefined && !inDepartmentScope(session, departmentId)) {
    return { ok: false, response: deny(403, "That belongs to another department") };
  }
  return { ok: true, session };
}

/** Page-level check. Returns the session or null when the page must show "not allowed". */
export async function pageAccess(permission: Permission, departmentId?: string): Promise<{ session: Session } | { session: Session | null; denied: true }> {
  const session = await getSession();
  if (!session) return { session: null, denied: true };
  if (!hasPermission(session.permissions, permission)) return { session, denied: true };
  if (departmentId !== undefined && !inDepartmentScope(session, departmentId)) return { session, denied: true };
  return { session };
}
