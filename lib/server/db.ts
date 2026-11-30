/**
 * Local SQLite database (built into Node 22+). Errors are never swallowed: a
 * damaged database stops the app instead of being replaced with empty data.
 */
import { mkdirSync } from "fs";
import path from "path";
import type { DatabaseSync } from "node:sqlite";
import { seed } from "./seed";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  title TEXT NOT NULL,
  department_id TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('admin','manager','viewer')),
  password_hash TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('light','dark','system'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS login_attempts (
  username TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS decisions (
  decision_id TEXT PRIMARY KEY,
  status TEXT NOT NULL CHECK (status IN ('accepted','rejected')),
  option_id TEXT,
  option_label TEXT,
  by_name TEXT NOT NULL,
  at TEXT NOT NULL,
  comment TEXT NOT NULL,
  fingerprint TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS escalations (
  decision_id TEXT PRIMARY KEY,
  by_name TEXT NOT NULL,
  at TEXT NOT NULL,
  reason TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS releases (
  key TEXT PRIMARY KEY,
  by_name TEXT NOT NULL,
  at TEXT NOT NULL,
  reason TEXT NOT NULL,
  signature TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS aircraft_clearances (
  aircraft_id TEXT PRIMARY KEY,
  by_name TEXT NOT NULL,
  at TEXT NOT NULL,
  reason TEXT NOT NULL,
  signature TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS notification_reads (
  user_id TEXT NOT NULL,
  notification_id TEXT NOT NULL,
  at TEXT NOT NULL,
  PRIMARY KEY (user_id, notification_id)
);
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  actor TEXT NOT NULL,
  department_id TEXT NOT NULL,
  category TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  detail TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS audit_no_update BEFORE UPDATE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;
CREATE TRIGGER IF NOT EXISTS audit_no_delete BEFORE DELETE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;
`;

// Next.js can load this module in several bundles; they must share one connection.
const holder = globalThis as unknown as { backofficeDb?: DatabaseSync };

export function db(): DatabaseSync {
  if (holder.backofficeDb) return holder.backofficeDb;
  const file = process.env.BACKOFFICE_DB ?? path.join(process.cwd(), "data", "runtime", "backoffice.sqlite");
  if (file !== ":memory:") mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = process.getBuiltinModule("node:sqlite");
  const connection = new sqlite.DatabaseSync(file);
  connection.exec("PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;");
  connection.exec(SCHEMA);
  transaction(connection, () => seed(connection));
  holder.backofficeDb = connection;
  return connection;
}

/** Close and forget the connection. Used by tests. */
export function closeDb(): void {
  holder.backofficeDb?.close();
  holder.backofficeDb = undefined;
}

export function transaction<T>(connection: DatabaseSync, fn: () => T): T {
  connection.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    connection.exec("COMMIT");
    return result;
  } catch (error) {
    connection.exec("ROLLBACK");
    throw error;
  }
}
