import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isAdmin } from "./permissions";
import type { User } from "./repo";
import { userForToken } from "./services/users";

export const SESSION_COOKIE = "bo_session";

export function homeFor(user: User): string {
  return isAdmin(user) ? "/admin" : "/dashboard";
}

export async function getCurrentUser(): Promise<User | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? userForToken(token) : null;
}

/** Use at the top of every signed-in page and server action. */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (!isAdmin(user)) redirect(homeFor(user));
  return user;
}
