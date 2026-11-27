import { readRuntimeValue, writeRuntimeValue } from "@/lib/agent-store";
import { AGENTS, BASELINE_SCENARIO, DEPARTMENTS, FLIGHTS, ROLE_PERMISSIONS, USERS } from "@/data/mock/defaults";
import { ROLES, type ActivityEvent, type MockState } from "@/lib/mock/types";

/**
 * Single access point for the mock backoffice state. Persisted in the existing
 * SQLite runtime_state table under one key. Reads fall back to defaults so a
 * missing or corrupt row never breaks the app.
 */

const KEY = "mock_backoffice_state";
const ACTIVITY_LIMIT = 300;

export function defaultMockState(): MockState {
  return {
    version: 1,
    users: structuredClone(USERS),
    departments: structuredClone(DEPARTMENTS),
    agents: structuredClone(AGENTS),
    rolePermissions: structuredClone(ROLE_PERMISSIONS),
    scenario: structuredClone(BASELINE_SCENARIO),
    decisions: {},
    activity: [],
    flights: structuredClone(FLIGHTS),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asArray<T>(value: unknown, fallback: T[]): T[] {
  return Array.isArray(value) ? (value as T[]) : fallback;
}

export function readMockState(): MockState {
  const base = defaultMockState();
  const raw = readRuntimeValue(KEY);
  if (!isRecord(raw) || raw.version !== 1) return base;
  const rolePerms = isRecord(raw.rolePermissions) ? raw.rolePermissions : {};
  const rolePermissions = { ...base.rolePermissions };
  for (const role of ROLES) {
    const list = rolePerms[role];
    if (Array.isArray(list)) rolePermissions[role] = list.filter((item): item is typeof base.rolePermissions.admin[number] => typeof item === "string");
  }
  return {
    version: 1,
    users: asArray(raw.users, base.users),
    departments: asArray(raw.departments, base.departments),
    agents: asArray(raw.agents, base.agents),
    rolePermissions,
    scenario: isRecord(raw.scenario) ? (raw.scenario as unknown as MockState["scenario"]) : base.scenario,
    decisions: isRecord(raw.decisions) ? (raw.decisions as MockState["decisions"]) : {},
    activity: asArray(raw.activity, []),
    flights: asArray(raw.flights, base.flights),
  };
}

export function writeMockState(state: MockState): void {
  writeRuntimeValue(KEY, state);
}

/** Read, change, write. Returns the new state. */
export function updateMockState(change: (draft: MockState) => void): MockState {
  const draft = readMockState();
  change(draft);
  writeMockState(draft);
  return draft;
}

export function recordActivity(state: MockState, event: Omit<ActivityEvent, "id" | "at">): void {
  const entry: ActivityEvent = {
    id: `act-${globalThis.crypto.randomUUID().slice(0, 8)}`,
    at: new Date().toISOString(),
    ...event,
  };
  state.activity = [entry, ...state.activity].slice(0, ACTIVITY_LIMIT);
}

export function resetMockState(): MockState {
  const fresh = defaultMockState();
  writeMockState(fresh);
  return fresh;
}
