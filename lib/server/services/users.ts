import { createHash, randomBytes, randomUUID } from "crypto";
import { isDepartmentId } from "../../engine/catalog";
import { db, transaction } from "../db";
import { hashPassword, verifyPassword } from "../password";
import { isAdmin, type Actor, type Level } from "../permissions";
import * as repo from "../repo";
import { createSignedToken, readSignedToken, sessionSecret } from "../session-token";
import { fail, log, ok, type Result } from "./result";

export const SESSION_HOURS = 8;
export const MIN_PASSWORD = 8;
export const MAX_FAILURES = 5;
export const LOCK_MINUTES = 15;

const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");
const LEVELS: Level[] = ["admin", "manager", "viewer"];

/** Checked even for unknown users, so response time does not reveal which names exist. */
let dummyHash: string | null = null;

export function login(username: string, password: string, now = Date.now()): Result & { token?: string } {
  const name = username.trim().toLowerCase();
  const since = now - LOCK_MINUTES * 60_000;
  if (repo.recentFailures(name, since) >= MAX_FAILURES) {
    return fail(`Too many failed attempts. Try again in ${LOCK_MINUTES} minutes.`);
  }
  const found = repo.findCredentials(name);
  dummyHash ??= hashPassword(randomBytes(12).toString("hex"));
  const matches = verifyPassword(password, found?.passwordHash ?? dummyHash);
  if (!found || !matches || !found.user.active) {
    repo.recordFailure(name, now);
    return fail("Wrong username or password.");
  }
  repo.clearFailures(name);
  repo.deleteSessionsBefore(now - SESSION_HOURS * 3_600_000);
  const secret = sessionSecret();
  const token = secret ? createSignedToken(found.user.id, now, secret) : randomBytes(32).toString("hex");
  if (!secret) repo.insertSession(tokenHash(token), found.user.id, now);
  log(found.user, "access", "Signed in", found.user.username);
  return { ...ok("Signed in."), token };
}

export function userForToken(token: string, now = Date.now()): repo.User | null {
  const secret = sessionSecret();
  const session = secret ? readSignedToken(token, secret) : repo.findSession(tokenHash(token));
  if (!session || now - session.createdAt > SESSION_HOURS * 3_600_000) return null;
  const user = repo.findUser(session.userId);
  return user?.active ? user : null;
}

export function logout(token: string): void {
  repo.deleteSession(tokenHash(token));
}

export interface UserInput {
  username: string;
  name: string;
  title: string;
  departmentId: string;
  level: string;
}

function validateProfile(input: Omit<UserInput, "username">): string | null {
  if (!input.name.trim()) return "Enter a name.";
  if (!isDepartmentId(input.departmentId)) return "Choose a department.";
  if (!LEVELS.includes(input.level as Level)) return "Choose an access level.";
  return null;
}

function validatePassword(password: string): string | null {
  return password.length < MIN_PASSWORD ? `The password needs at least ${MIN_PASSWORD} characters.` : null;
}

export function createUser(actor: Actor, input: UserInput, password: string): Result {
  if (!isAdmin(actor)) return fail("Only an administrator can create users.");
  const username = input.username.trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) return fail("Username: 3–32 lowercase letters, numbers, dots, dashes or underscores.");
  const error = validateProfile(input) ?? validatePassword(password);
  if (error) return fail(error);
  return transaction(db(), () => {
    if (repo.findCredentials(username)) return fail("That username already exists.");
    repo.insertUser(
      {
        id: `u-${randomUUID()}`,
        username,
        name: input.name.trim().slice(0, 80),
        title: input.title.trim().slice(0, 80),
        departmentId: input.departmentId as repo.User["departmentId"],
        level: input.level as Level,
      },
      hashPassword(password),
    );
    log(actor, "users", "Created user", username, `${input.departmentId}, ${input.level}`);
    return ok(`User ${username} created.`);
  });
}

export function updateUser(actor: Actor, userId: string, input: Omit<UserInput, "username"> & { active: boolean }): Result {
  if (!isAdmin(actor)) return fail("Only an administrator can edit users.");
  const error = validateProfile(input);
  if (error) return fail(error);
  return transaction(db(), () => {
    const user = repo.findUser(userId);
    if (!user) return fail("User not found.");
    if (user.id === actor.id && (!input.active || input.level !== "admin")) {
      return fail("You cannot disable your own account or remove your own administrator access.");
    }
    const losesAdmin = user.level === "admin" && user.active && (!input.active || input.level !== "admin");
    if (losesAdmin && repo.listUsers().filter((u) => u.level === "admin" && u.active).length <= 1) {
      return fail("The last active administrator cannot be disabled or demoted.");
    }
    const next: repo.User = {
      ...user,
      name: input.name.trim().slice(0, 80),
      title: input.title.trim().slice(0, 80),
      departmentId: input.departmentId as repo.User["departmentId"],
      level: input.level as Level,
      active: input.active,
    };
    repo.updateUser(next);
    if (!next.active) repo.deleteUserSessions(user.id);
    log(actor, "users", "Updated user", user.username, `${next.departmentId}, ${next.level}, ${next.active ? "active" : "disabled"}`);
    return ok(`User ${user.username} saved.`);
  });
}

export function resetPassword(actor: Actor, userId: string, password: string): Result {
  if (!isAdmin(actor)) return fail("Only an administrator can reset passwords.");
  const error = validatePassword(password);
  if (error) return fail(error);
  const user = repo.findUser(userId);
  if (!user) return fail("User not found.");
  transaction(db(), () => {
    repo.setPasswordHash(user.id, hashPassword(password));
    repo.deleteUserSessions(user.id);
    repo.clearFailures(user.username);
    log(actor, "users", "Reset password", user.username);
  });
  return ok(`Password reset. ${user.username} must sign in again.`);
}

/** Signs the user out everywhere. */
export function changeOwnPassword(actor: Actor, current: string, next: string): Result {
  const user = repo.findUser(actor.id);
  const credentials = user && repo.findCredentials(user.username);
  if (!credentials || !verifyPassword(current, credentials.passwordHash)) return fail("The current password is wrong.");
  const error = validatePassword(next);
  if (error) return fail(error);
  transaction(db(), () => {
    repo.setPasswordHash(actor.id, hashPassword(next));
    repo.deleteUserSessions(actor.id);
    log(actor, "access", "Changed own password", credentials.user.username);
  });
  return ok("Password changed. Sign in with the new password.");
}

export function setTheme(actor: Actor, theme: string): Result {
  const user = repo.findUser(actor.id);
  if (!user || (theme !== "light" && theme !== "dark" && theme !== "system")) return fail("Unknown theme.");
  repo.updateUser({ ...user, theme });
  return ok("Theme saved.");
}
