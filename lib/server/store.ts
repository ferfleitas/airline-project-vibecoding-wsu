import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "fs";
import path from "path";
import type { Role } from "../engine/types";
import { hashPassword } from "./password";

export interface User {
  id: string;
  username: string;
  name: string;
  role: Role;
  title: string;
  passwordHash: string;
}

export type DecisionStatus = "pendiente" | "escalada" | "aprobada" | "rechazada";

export interface DecisionRecord {
  status: Exclude<DecisionStatus, "pendiente">;
  /** Chosen option for approvals. */
  optionId: string | null;
  by: string;
  at: string;
  comment: string;
}

export interface EscalationRecord {
  by: string;
  at: string;
  reason: string;
}

export interface ReleaseRecord {
  by: string;
  at: string;
  reason: string;
}

export interface LogEntry {
  id: string;
  at: string;
  actor: string;
  role: Role;
  action: string;
  target: string;
  detail: string;
}

export interface State {
  users: User[];
  sessions: Record<string, { userId: string; createdAt: string }>;
  /** Human decisions, keyed by decision id. */
  decisions: Record<string, DecisionRecord>;
  /** Escalations from POO to gerente, keyed by decision id. */
  escalations: Record<string, EscalationRecord>;
  /** Hard-block releases, keyed by `${decisionId}:${optionId}`. Only the gerente can release. */
  releases: Record<string, ReleaseRecord>;
  /** Maintenance clearances, keyed by aircraft id. */
  aircraftCleared: Record<string, ReleaseRecord>;
  /** Notification ids already read, per user id. */
  readNotifications: Record<string, string[]>;
  log: LogEntry[];
}

const STATE_FILE = path.join(process.cwd(), "data", "runtime", "backoffice-state.json");

/** Demo accounts. Passwords are for the classroom demo only. */
const DEMO_USERS: { id: string; username: string; name: string; role: Role; title: string; password: string }[] = [
  { id: "u-admin", username: "gerente", name: "Laura Méndez", role: "admin", title: "Gerente de operaciones (admin)", password: "gerente123" },
  { id: "u-poo", username: "poo", name: "Alex Morgan", role: "poo", title: "POO · Operaciones de vuelo", password: "poo123" },
  { id: "u-mx", username: "mantenimiento", name: "Dana Ruiz", role: "maintenance", title: "Operador de mantenimiento", password: "mant123" },
];

function emptyState(): State {
  return {
    users: DEMO_USERS.map(({ password, ...u }) => ({ ...u, passwordHash: hashPassword(password) })),
    sessions: {},
    decisions: {},
    escalations: {},
    releases: {},
    aircraftCleared: {},
    readNotifications: {},
    log: [],
  };
}

/**
 * No in-memory cache: Next.js can load this module in several route bundles,
 * so every read goes to the file to keep them in sync.
 */
export function readState(): State {
  if (!existsSync(STATE_FILE)) {
    const fresh = emptyState();
    writeState(fresh);
    return fresh;
  }
  try {
    return JSON.parse(readFileSync(STATE_FILE, "utf8")) as State;
  } catch {
    return emptyState();
  }
}

export function writeState(state: State): void {
  mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  const tmp = `${STATE_FILE}.tmp`;
  writeFileSync(tmp, JSON.stringify(state, null, 2));
  renameSync(tmp, STATE_FILE);
}

/** Applies a change to the state and writes it to disk. */
export function mutate(fn: (state: State) => void): State {
  const state = readState();
  fn(state);
  writeState(state);
  return state;
}

export function addLog(state: State, entry: Omit<LogEntry, "id" | "at">): void {
  state.log.push({
    id: `log-${state.log.length + 1}`,
    at: new Date().toISOString(),
    ...entry,
  });
}
