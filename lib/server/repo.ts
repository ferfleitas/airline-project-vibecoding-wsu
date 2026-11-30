/** All SQL lives here and in db.ts / seed.ts. */
import type { DepartmentId } from "../engine/types";
import { db } from "./db";
import type { Actor, Level } from "./permissions";

export type Theme = "light" | "dark" | "system";

export interface User extends Actor {
  username: string;
  title: string;
  active: boolean;
  theme: Theme;
}

export interface DecisionRecord {
  status: "accepted" | "rejected";
  optionId: string | null;
  optionLabel: string | null;
  by: string;
  at: string;
  comment: string;
  fingerprint: string;
}

export interface Stamp {
  by: string;
  at: string;
  reason: string;
}

export interface SignedStamp extends Stamp {
  signature: string;
}

export interface AuditEntry {
  id: number;
  at: string;
  actor: string;
  departmentId: string;
  category: string;
  action: string;
  target: string;
  detail: string;
}

type Row = Record<string, string | number | null>;

const all = (sql: string, ...args: (string | number | null)[]) => db().prepare(sql).all(...args) as Row[];
const one = (sql: string, ...args: (string | number | null)[]) => db().prepare(sql).get(...args) as Row | undefined;
const run = (sql: string, ...args: (string | number | null)[]) => db().prepare(sql).run(...args);

/* Users and sessions */

function toUser(r: Row): User {
  return {
    id: String(r.id),
    username: String(r.username),
    name: String(r.name),
    title: String(r.title),
    departmentId: r.department_id as DepartmentId,
    level: r.level as Level,
    active: r.active === 1,
    theme: r.theme as Theme,
  };
}

export function listUsers(): User[] {
  return all("SELECT * FROM users ORDER BY department_id, username").map(toUser);
}

export function findUser(id: string): User | null {
  const r = one("SELECT * FROM users WHERE id = ?", id);
  return r ? toUser(r) : null;
}

export function findCredentials(username: string): { user: User; passwordHash: string } | null {
  const r = one("SELECT * FROM users WHERE username = ?", username);
  return r ? { user: toUser(r), passwordHash: String(r.password_hash) } : null;
}

export function insertUser(u: Omit<User, "active" | "theme">, passwordHash: string): void {
  run(
    "INSERT INTO users (id, username, name, title, department_id, level, password_hash) VALUES (?, ?, ?, ?, ?, ?, ?)",
    u.id, u.username, u.name, u.title, u.departmentId, u.level, passwordHash,
  );
}

export function updateUser(u: User): void {
  run(
    "UPDATE users SET name = ?, title = ?, department_id = ?, level = ?, active = ?, theme = ? WHERE id = ?",
    u.name, u.title, u.departmentId, u.level, u.active ? 1 : 0, u.theme, u.id,
  );
}

export function setPasswordHash(userId: string, hash: string): void {
  run("UPDATE users SET password_hash = ? WHERE id = ?", hash, userId);
}

export function insertSession(tokenHash: string, userId: string, createdAt: number): void {
  run("INSERT INTO sessions (token_hash, user_id, created_at) VALUES (?, ?, ?)", tokenHash, userId, createdAt);
}

export function findSession(tokenHash: string): { userId: string; createdAt: number } | null {
  const r = one("SELECT user_id, created_at FROM sessions WHERE token_hash = ?", tokenHash);
  return r ? { userId: String(r.user_id), createdAt: Number(r.created_at) } : null;
}

export function deleteSession(tokenHash: string): void {
  run("DELETE FROM sessions WHERE token_hash = ?", tokenHash);
}

export function deleteUserSessions(userId: string): void {
  run("DELETE FROM sessions WHERE user_id = ?", userId);
}

export function deleteSessionsBefore(time: number): void {
  run("DELETE FROM sessions WHERE created_at < ?", time);
}

export function recentFailures(username: string, since: number): number {
  return Number(one("SELECT COUNT(*) AS n FROM login_attempts WHERE username = ? AND at >= ?", username, since)?.n ?? 0);
}

export function recordFailure(username: string, at: number): void {
  run("INSERT INTO login_attempts (username, at) VALUES (?, ?)", username, at);
}

export function clearFailures(username: string): void {
  run("DELETE FROM login_attempts WHERE username = ?", username);
}

/* Settings */

export function allSettings(): Record<string, { value: unknown; updatedAt: string; updatedBy: string }> {
  return Object.fromEntries(
    all("SELECT * FROM settings").map((r) => [
      String(r.key),
      { value: JSON.parse(String(r.value)), updatedAt: String(r.updated_at), updatedBy: String(r.updated_by) },
    ]),
  );
}

export function getSetting<T>(key: string): T | undefined {
  const r = one("SELECT value FROM settings WHERE key = ?", key);
  return r ? (JSON.parse(String(r.value)) as T) : undefined;
}

export function setSetting(key: string, value: unknown, by: string): void {
  run(
    `INSERT INTO settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    key, JSON.stringify(value), new Date().toISOString(), by,
  );
}

export function deleteSetting(key: string): void {
  run("DELETE FROM settings WHERE key = ?", key);
}

/* Decisions, escalations, releases */

export function decisionRecords(): Map<string, DecisionRecord> {
  return new Map(
    all("SELECT * FROM decisions").map((r) => [
      String(r.decision_id),
      {
        status: r.status as DecisionRecord["status"],
        optionId: r.option_id as string | null,
        optionLabel: r.option_label as string | null,
        by: String(r.by_name),
        at: String(r.at),
        comment: String(r.comment),
        fingerprint: String(r.fingerprint),
      },
    ]),
  );
}

export function saveDecision(id: string, d: DecisionRecord): void {
  run(
    `INSERT OR REPLACE INTO decisions (decision_id, status, option_id, option_label, by_name, at, comment, fingerprint)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    id, d.status, d.optionId, d.optionLabel, d.by, d.at, d.comment, d.fingerprint,
  );
}

export function escalations(): Map<string, Stamp> {
  return new Map(
    all("SELECT * FROM escalations").map((r) => [String(r.decision_id), { by: String(r.by_name), at: String(r.at), reason: String(r.reason) }]),
  );
}

export function saveEscalation(id: string, s: Stamp): void {
  run("INSERT OR REPLACE INTO escalations (decision_id, by_name, at, reason) VALUES (?, ?, ?, ?)", id, s.by, s.at, s.reason);
}

function signed(r: Row): SignedStamp {
  return { by: String(r.by_name), at: String(r.at), reason: String(r.reason), signature: String(r.signature) };
}

export function releases(): Map<string, SignedStamp> {
  return new Map(all("SELECT * FROM releases").map((r) => [String(r.key), signed(r)]));
}

export function saveRelease(key: string, s: SignedStamp): void {
  run("INSERT OR REPLACE INTO releases (key, by_name, at, reason, signature) VALUES (?, ?, ?, ?, ?)", key, s.by, s.at, s.reason, s.signature);
}

export function clearances(): Map<string, SignedStamp> {
  return new Map(all("SELECT * FROM aircraft_clearances").map((r) => [String(r.aircraft_id), signed(r)]));
}

export function saveClearance(aircraftId: string, s: SignedStamp): void {
  run(
    "INSERT OR REPLACE INTO aircraft_clearances (aircraft_id, by_name, at, reason, signature) VALUES (?, ?, ?, ?, ?)",
    aircraftId, s.by, s.at, s.reason, s.signature,
  );
}

/* Notifications */

export function allReads(): { userId: string; notificationId: string }[] {
  return all("SELECT user_id, notification_id FROM notification_reads").map((r) => ({
    userId: String(r.user_id),
    notificationId: String(r.notification_id),
  }));
}

export function markRead(userId: string, notificationId: string): void {
  run("INSERT OR IGNORE INTO notification_reads (user_id, notification_id, at) VALUES (?, ?, ?)", userId, notificationId, new Date().toISOString());
}

export function clearScenarioData(): void {
  for (const table of ["decisions", "escalations", "releases", "aircraft_clearances", "notification_reads"]) {
    run(`DELETE FROM ${table}`);
  }
}

/* Audit */

export function addAudit(entry: Omit<AuditEntry, "id" | "at">): void {
  run(
    "INSERT INTO audit_log (at, actor, department_id, category, action, target, detail) VALUES (?, ?, ?, ?, ?, ?, ?)",
    new Date().toISOString(), entry.actor, entry.departmentId, entry.category, entry.action, entry.target, entry.detail,
  );
}

export function auditEntries(filter: { departmentId?: string; category?: string; search?: string; limit?: number } = {}): AuditEntry[] {
  const where: string[] = [];
  const args: (string | number)[] = [];
  if (filter.departmentId) {
    where.push("department_id = ?");
    args.push(filter.departmentId);
  }
  if (filter.category) {
    where.push("category = ?");
    args.push(filter.category);
  }
  if (filter.search) {
    where.push("(actor LIKE ? OR action LIKE ? OR target LIKE ? OR detail LIKE ?)");
    args.push(...Array<string>(4).fill(`%${filter.search}%`));
  }
  const sql = `SELECT * FROM audit_log ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY id DESC LIMIT ?`;
  return all(sql, ...args, filter.limit ?? 200).map((r) => ({
    id: Number(r.id),
    at: String(r.at),
    actor: String(r.actor),
    departmentId: String(r.department_id),
    category: String(r.category),
    action: String(r.action),
    target: String(r.target),
    detail: String(r.detail),
  }));
}
