import { cookies } from "next/headers";
import { permissionsFor } from "@/lib/auth/permissions";
import { readMockState } from "@/lib/mock/store";
import type { MockState, MockUser, Permission, Role } from "@/lib/mock/types";

/**
 * DEMO SESSION. The selected user is kept in a cookie. There is no password and
 * no identity provider. To add real auth, replace getSession() and keep the
 * Session shape; every page and API route reads only from here.
 */

export const SESSION_COOKIE = "wsu_demo_user";

export type Session = {
  user: MockUser;
  role: Role;
  departmentId: string;
  permissions: Permission[];
};

/** Serializable subset passed to client components. */
export type SessionView = {
  userId: string;
  userName: string;
  title: string;
  role: Role;
  departmentId: string;
  departmentName: string;
  permissions: Permission[];
  users: { id: string; name: string; title: string; role: Role; departmentId: string; active: boolean }[];
};

function fallbackUser(state: MockState): MockUser | null {
  return state.users.find((user) => user.id === "alex-morgan" && user.active)
    ?? state.users.find((user) => user.active)
    ?? null;
}

export function resolveSession(state: MockState, userId: string | undefined): Session | null {
  const requested = userId ? state.users.find((user) => user.id === userId && user.active) : undefined;
  const user = requested ?? fallbackUser(state);
  if (!user) return null;
  return {
    user,
    role: user.role,
    departmentId: user.departmentId,
    permissions: permissionsFor(state, user.role),
  };
}

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  return resolveSession(readMockState(), store.get(SESSION_COOKIE)?.value);
}

export function toSessionView(session: Session, state: MockState): SessionView {
  const department = state.departments.find((item) => item.id === session.departmentId);
  return {
    userId: session.user.id,
    userName: session.user.name,
    title: session.user.title,
    role: session.role,
    departmentId: session.departmentId,
    departmentName: session.departmentId === "all" ? "All departments" : department?.name ?? session.departmentId,
    permissions: session.permissions,
    users: state.users.map((user) => ({
      id: user.id,
      name: user.name,
      title: user.title,
      role: user.role,
      departmentId: user.departmentId,
      active: user.active,
    })),
  };
}
