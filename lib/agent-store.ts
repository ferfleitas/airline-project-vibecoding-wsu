import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  applyOverlay,
  defaultDocument,
  isSeatId,
  normalizeDocument,
  parseDocumentText,
  type AgentEditorModel,
  type ProfileOverlay,
} from "@/lib/agent-profile";
import type { AgentReport } from "@/lib/contract";
import {
  defaultExecution,
  executionPatch,
  parseExecution,
  type ExecutionState,
} from "@/lib/execution-state";
import { runAgents } from "@/lib/run-agents";
import { applySettingsCommand, defaultSettings, parseSettings, type ConsoleSettings } from "@/lib/console-settings";
import {
  MAX_CUSTOM_AGENTS,
  newCustomAgentId,
  parseCustomAgentInput,
  parseStoredCustomAgent,
  validTargets,
  type CustomAgent,
} from "@/lib/custom-agents";
import type { SeatId } from "@/lib/regulatory-engine";
import type { DeskSeed } from "@/lib/seed-types";

type ProfileRow = {
  id: string;
  name: string;
  role: string;
  rules: string[];
  document: Record<string, unknown>;
  updatedAt: string;
};

let database: DatabaseSync | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cell(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  if (typeof value !== "string") throw new Error(`SQLite column ${key} is missing`);
  return value;
}

function runtimeDb(): DatabaseSync {
  if (database) return database;
  const directory = path.join(process.cwd(), "data", "runtime");
  fs.mkdirSync(directory, { recursive: true });
  const db = new DatabaseSync(path.join(directory, "console.sqlite"));
  db.exec(`
    PRAGMA busy_timeout = 2000;
    CREATE TABLE IF NOT EXISTS agent_profile (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      document TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS runtime_state (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS custom_agent (
      id TEXT PRIMARY KEY,
      document TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  database = db;
  return db;
}

function readProfileRow(id: string): ProfileRow | null {
  const row: unknown = runtimeDb().prepare(
    "SELECT id, name, role, document, updated_at FROM agent_profile WHERE id = ?",
  ).get(id);
  if (!isRecord(row)) return null;
  const documentText = cell(row, "document");
  let parsed: unknown;
  try {
    parsed = JSON.parse(documentText);
  } catch {
    throw new Error(`Saved profile for ${id} is not valid JSON`);
  }
  if (!isRecord(parsed)) throw new Error(`Saved profile for ${id} is not an object`);
  const rules = Array.isArray(parsed.rules) && parsed.rules.every((item) => typeof item === "string")
    ? parsed.rules
    : [];
  return {
    id: cell(row, "id"),
    name: cell(row, "name"),
    role: cell(row, "role"),
    rules,
    document: parsed,
    updatedAt: cell(row, "updated_at"),
  };
}

function listProfileRows(): ProfileRow[] {
  const rows: unknown = runtimeDb().prepare(
    "SELECT id, name, role, document, updated_at FROM agent_profile",
  ).all();
  if (!Array.isArray(rows)) return [];
  const profiles: ProfileRow[] = [];
  for (const row of rows) {
    if (!isRecord(row)) continue;
    const saved = readProfileRow(cell(row, "id"));
    if (saved) profiles.push(saved);
  }
  return profiles;
}

export type SavedProfile = {
  id: string;
  name: string;
  role: string;
  rules: string[];
  document: Record<string, unknown>;
  updatedAt: string;
};

export function listSavedProfiles(): SavedProfile[] {
  return listProfileRows().map((row) => ({ ...row }));
}

export function applySavedProfiles(reports: AgentReport[]): AgentReport[] {
  const overlays = new Map(listProfileRows().map((row) => [row.id, {
    id: row.id,
    name: row.name,
    role: row.role,
    rules: row.rules,
  } satisfies ProfileOverlay]));
  return reports.map((report) => applyOverlay(report, overlays.get(report.identity.id)));
}

function editorModel(report: AgentReport, saved: ProfileRow | null): AgentEditorModel {
  const id = report.identity.id;
  if (!isSeatId(id)) throw new Error(`Agent ${id} is not a seat on this desk`);
  const applied = applyOverlay(report, saved
    ? { id: saved.id, name: saved.name, role: saved.role, rules: saved.rules }
    : undefined);
  const document = saved?.document ?? defaultDocument(report);
  const cannot = Array.isArray(document.cannot) && document.cannot.every((item) => typeof item === "string")
    ? document.cannot
    : [];
  return {
    id,
    name: applied.identity.name,
    role: applied.identity.role,
    authority: applied.authority,
    ruleIds: Array.isArray(document.ruleIds) && document.ruleIds.every((item) => typeof item === "string")
      ? document.ruleIds
      : [],
    rules: applied.rules,
    cannot,
    documentText: JSON.stringify(document, null, 2),
    updatedAt: saved?.updatedAt ?? null,
    customized: saved !== null,
    finding: report.finding,
    recommendation: report.recommendation,
    unknowns: report.unknowns,
    evidence: report.evidence,
    humanCounterpart: report.humanCounterpart,
    inputs: report.inputs,
    fileName: report.identity.name,
  };
}

export function loadAgentEditorModels(seed: DeskSeed): AgentEditorModel[] {
  const reports = runAgents(seed);
  const saved = new Map(listProfileRows().map((row) => [row.id, row]));
  return reports.map((report) => editorModel(report, saved.get(report.identity.id) ?? null));
}

export function saveAgentDocument(seed: DeskSeed, id: SeatId, documentText: string): AgentEditorModel {
  const report = runAgents(seed).find((item) => item.identity.id === id);
  if (!report) throw new Error(`Agent ${id} is not running on this desk`);
  const normalized = normalizeDocument(id, parseDocumentText(documentText), defaultDocument(report));
  const updatedAt = new Date().toISOString();
  runtimeDb().prepare(`
    INSERT INTO agent_profile (id, name, role, document, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      role = excluded.role,
      document = excluded.document,
      updated_at = excluded.updated_at
  `).run(id, normalized.name, normalized.role, JSON.stringify(normalized.document), updatedAt);
  const saved = readProfileRow(id);
  return editorModel(report, saved);
}

export function resetAgentDocument(seed: DeskSeed, id: SeatId): AgentEditorModel {
  const report = runAgents(seed).find((item) => item.identity.id === id);
  if (!report) throw new Error(`Agent ${id} is not running on this desk`);
  runtimeDb().prepare("DELETE FROM agent_profile WHERE id = ?").run(id);
  return editorModel(report, null);
}

export function readExecution(): ExecutionState {
  const row: unknown = runtimeDb().prepare(
    "SELECT value FROM runtime_state WHERE key = ?",
  ).get("execution");
  if (!isRecord(row) || typeof row.value !== "string") return defaultExecution();
  try {
    return parseExecution(JSON.parse(row.value));
  } catch {
    return defaultExecution();
  }
}

export function writeExecution(patch: unknown): ExecutionState {
  const next = { ...readExecution(), ...executionPatch(patch) };
  runtimeDb().prepare(`
    INSERT INTO runtime_state (key, value, updated_at)
    VALUES ('execution', ?, ?)
    ON CONFLICT(key) DO UPDATE SET
      value = excluded.value,
      updated_at = excluded.updated_at
  `).run(JSON.stringify(next), new Date().toISOString());
  return next;
}

const SETTINGS_KEY = "settings";

export function readSettings(): ConsoleSettings {
  const row: unknown = runtimeDb().prepare(
    "SELECT value FROM runtime_state WHERE key = ?",
  ).get(SETTINGS_KEY);
  if (!isRecord(row) || typeof row.value !== "string") return defaultSettings();
  try {
    return parseSettings(JSON.parse(row.value));
  } catch {
    return defaultSettings();
  }
}

export function updateSettings(command: unknown): ConsoleSettings {
  const next = applySettingsCommand(readSettings(), command);
  runtimeDb().prepare(`
    INSERT INTO runtime_state (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET
      value = excluded.value,
      updated_at = excluded.updated_at
  `).run(SETTINGS_KEY, JSON.stringify(next), new Date().toISOString());
  return next;
}

export function listCustomAgents(): CustomAgent[] {
  const rows: unknown = runtimeDb().prepare(
    "SELECT document FROM custom_agent ORDER BY created_at",
  ).all();
  if (!Array.isArray(rows)) return [];
  const agents: CustomAgent[] = [];
  for (const row of rows) {
    if (!isRecord(row) || typeof row.document !== "string") continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(row.document);
    } catch {
      continue;
    }
    const agent = parseStoredCustomAgent(parsed);
    if (agent) agents.push(agent);
  }
  const known = new Set(validTargets(agents.map((agent) => agent.id)));
  return agents.map((agent) => ({
    ...agent,
    connectsTo: agent.connectsTo.filter((target) => target !== agent.id && known.has(target)),
  }));
}

function writeCustomAgent(agent: CustomAgent) {
  runtimeDb().prepare(`
    INSERT INTO custom_agent (id, document, created_at, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      document = excluded.document,
      updated_at = excluded.updated_at
  `).run(agent.id, JSON.stringify(agent), agent.createdAt, agent.updatedAt);
}

export function createCustomAgent(body: unknown): CustomAgent {
  const existing = listCustomAgents();
  if (existing.length >= MAX_CUSTOM_AGENTS) {
    throw new Error(`This desk already has ${MAX_CUSTOM_AGENTS} declared agents`);
  }
  const id = newCustomAgentId();
  const input = parseCustomAgentInput(body, id, existing.map((agent) => agent.id));
  const now = new Date().toISOString();
  const agent: CustomAgent = { id, ...input, createdAt: now, updatedAt: now };
  writeCustomAgent(agent);
  return agent;
}

export function updateCustomAgent(id: string, body: unknown): CustomAgent {
  const existing = listCustomAgents();
  const current = existing.find((agent) => agent.id === id);
  if (!current) throw new Error("That agent is not on this desk");
  const input = parseCustomAgentInput(body, id, existing.map((agent) => agent.id));
  const agent: CustomAgent = { ...current, ...input, updatedAt: new Date().toISOString() };
  writeCustomAgent(agent);
  return agent;
}

export function deleteCustomAgent(id: string): void {
  const result = runtimeDb().prepare("DELETE FROM custom_agent WHERE id = ?").run(id);
  if (Number(result.changes) === 0) throw new Error("That agent is not on this desk");
}

/** Generic runtime key-value access for the mock backoffice state. */
export function readRuntimeValue(key: string): unknown {
  const row: unknown = runtimeDb().prepare("SELECT value FROM runtime_state WHERE key = ?").get(key);
  if (!isRecord(row) || typeof row.value !== "string") return null;
  try {
    return JSON.parse(row.value);
  } catch {
    return null;
  }
}

export function writeRuntimeValue(key: string, value: unknown): void {
  runtimeDb().prepare(`
    INSERT INTO runtime_state (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET
      value = excluded.value,
      updated_at = excluded.updated_at
  `).run(key, JSON.stringify(value), new Date().toISOString());
}
