"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, homeFor, requireUser } from "@/lib/server/auth";
import { finish, text } from "@/lib/server/forms";
import * as users from "@/lib/server/services/users";

export async function login(formData: FormData): Promise<void> {
  const result = users.login(text(formData, "username"), text(formData, "password"));
  const user = result.token ? users.userForToken(result.token) : null;
  if (!result.token || !user) redirect(`/login?${new URLSearchParams({ msg: result.message, error: "1" })}`);
  (await cookies()).set(SESSION_COOKIE, result.token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: users.SESSION_HOURS * 3600,
  });
  redirect(homeFor(user));
}

export async function logout(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) users.logout(token);
  jar.delete(SESSION_COOKIE);
  redirect("/login");
}

export async function changePassword(formData: FormData): Promise<void> {
  const user = await requireUser();
  const next = text(formData, "next");
  if (next !== text(formData, "confirm")) finish(formData, { ok: false, message: "The new passwords do not match." });
  const result = users.changeOwnPassword(user, text(formData, "current"), next);
  if (!result.ok) finish(formData, result);
  (await cookies()).delete(SESSION_COOKIE);
  redirect(`/login?${new URLSearchParams({ msg: result.message })}`);
}

export async function setTheme(formData: FormData): Promise<void> {
  const user = await requireUser();
  finish(formData, users.setTheme(user, text(formData, "theme")));
}
