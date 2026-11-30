import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "../engine/types";
import { readState, type User } from "./store";

export const SESSION_COOKIE = "bo_session";
const SESSION_HOURS = 8;

export function homeFor(role: Role): string {
  if (role === "admin") return "/gerente";
  if (role === "poo") return "/poo";
  return "/mantenimiento";
}

/** Admin (gerente) can open every page. Other roles only their allowed pages. */
export function canAccess(role: Role, allowed: Role[]): boolean {
  return role === "admin" || allowed.includes(role);
}

export async function getCurrentUser(): Promise<User | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const state = readState();
  const session = state.sessions[token];
  if (!session) return null;
  const ageHours = (Date.now() - new Date(session.createdAt).getTime()) / 3_600_000;
  if (ageHours > SESSION_HOURS) return null;
  return state.users.find((u) => u.id === session.userId) ?? null;
}

/** Use at the top of a page. Redirects to /login or to the user's home when the role is not allowed. */
export async function requireUser(allowed: Role[]): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, allowed)) redirect(homeFor(user.role));
  return user;
}
