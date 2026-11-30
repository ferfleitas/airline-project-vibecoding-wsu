import { validateAlertSettings, type AlertSettings } from "../../engine/alerts";
import { findAgent, getAgent } from "../../engine/catalog";
import {
  PARAM_DEFS,
  defaultAppSettings,
  validateAgentSettings,
  validateAppSettings,
  validateParam,
  type AgentSettings,
  type AppSettings,
} from "../../engine/settings";
import { appStatus } from "../../engine/status";
import type { AgentId } from "../../engine/types";
import { db, transaction } from "../db";
import { loadModel } from "../model";
import { canConfigureAgent, canTestApp, isAdmin, validateMatrix, type Actor, type PermissionMatrix } from "../permissions";
import * as repo from "../repo";
import { fail, log, ok, type Result } from "./result";

const NOT_ALLOWED = "You do not have permission to change these settings.";

function mayConfigure(actor: Actor, agentId: string): agentId is AgentId {
  return !!findAgent(agentId) && canConfigureAgent(actor, loadModel().permissions, agentId as AgentId);
}

const isGroup = (value: unknown): value is object => typeof value === "object" && value !== null && !Array.isArray(value);

/** Only the values that differ, as "group.name: old → new", for the audit log. */
function changes(before: object, after: object, prefix = ""): string {
  const a = before as Record<string, unknown>;
  const show = (value: unknown) => (Array.isArray(value) ? value.join(", ") : String(value));
  return Object.entries(after)
    .filter(([key, value]) => JSON.stringify(a[key]) !== JSON.stringify(value))
    .map(([key, value]) => {
      const old = a[key];
      return isGroup(old) && isGroup(value) ? changes(old, value, `${prefix}${key}.`) : `${prefix}${key}: ${show(old)} → ${show(value)}`;
    })
    .join("; ");
}

/** Save the engine parameters of one agent. Nothing is saved if any value is invalid. */
export function saveParams(actor: Actor, agentId: string, values: Record<string, number>, reason: string): Result {
  if (!mayConfigure(actor, agentId)) return fail(NOT_ALLOWED);
  const current = loadModel().settings.params;
  const changed = PARAM_DEFS.filter((d) => d.agentId === agentId && d.key in values && values[d.key] !== current[d.key]);
  for (const def of changed) {
    const error = validateParam(def.key, values[def.key], reason);
    if (error) return fail(error);
  }
  if (changed.length === 0) return ok("No changes.");
  transaction(db(), () => {
    for (const def of changed) {
      if (values[def.key] === def.default) repo.deleteSetting(`param:${def.key}`);
      else repo.setSetting(`param:${def.key}`, values[def.key], actor.name);
      log(actor, "settings", "Changed parameter", `${getAgent(agentId).name}: ${def.label}`, `${current[def.key]} → ${values[def.key]}${reason.trim() ? `. Reason: ${reason.trim().slice(0, 500)}` : ""}`);
    }
  });
  return ok(`${changed.length} setting${changed.length === 1 ? "" : "s"} saved. Suggestions were recalculated.`);
}

/** Behaviour of one agent. Turning it off or simulating an outage is for administrators. */
export function saveAgent(actor: Actor, agentId: string, patch: Partial<AgentSettings>): Result {
  if (!mayConfigure(actor, agentId)) return fail(NOT_ALLOWED);
  const current = loadModel().settings.agents[agentId];
  const next: AgentSettings = {
    ...current,
    ...patch,
    autonomy: { ...current.autonomy, ...patch.autonomy },
    channels: { ...current.channels, ...patch.channels },
  };
  if (!isAdmin(actor) && (next.enabled !== current.enabled || next.outage !== current.outage)) {
    return fail("Only an administrator can turn an agent off or simulate an outage.");
  }
  const error = validateAgentSettings(agentId, next);
  if (error) return fail(error);
  const detail = changes(current, next);
  if (!detail) return ok("No changes.");
  transaction(db(), () => {
    repo.setSetting(`agent:${agentId}`, next, actor.name);
    log(actor, "settings", "Changed agent", getAgent(agentId).name, detail);
  });
  return ok("Agent settings saved.");
}

export function restoreAgent(actor: Actor, agentId: string): Result {
  if (!mayConfigure(actor, agentId)) return fail(NOT_ALLOWED);
  const agent = getAgent(agentId);
  const keys = [
    `agent:${agentId}`,
    ...agent.apps.map((a) => `app:${a.id}`),
    ...PARAM_DEFS.filter((d) => d.agentId === agentId).map((d) => `param:${d.key}`),
  ];
  const { agents, apps } = loadModel().settings;
  const state = agents[agentId];
  const simulated = agent.apps.some((a) => apps[a.id].failed || apps[a.id].dataAgeMin !== defaultAppSettings(a.id).dataAgeMin);
  if (!isAdmin(actor) && (!state.enabled || state.outage || simulated)) {
    return fail("Only an administrator can restore an agent that is off or has a simulated problem.");
  }
  transaction(db(), () => {
    keys.forEach((key) => repo.deleteSetting(key));
    log(actor, "settings", "Restored defaults", agent.name);
  });
  return ok("Defaults restored.");
}

function appOwner(appId: string): AgentId | null {
  const agentId = appId.split(".")[0];
  return findAgent(agentId)?.apps.some((a) => a.id === appId) ? (agentId as AgentId) : null;
}

export function saveApp(actor: Actor, appId: string, patch: Partial<AppSettings>): Result {
  const owner = appOwner(appId);
  if (!owner || !mayConfigure(actor, owner)) return fail(NOT_ALLOWED);
  const current = loadModel().settings.apps[appId];
  const next = { ...current, ...patch };
  if (!isAdmin(actor) && (next.failed !== current.failed || next.dataAgeMin !== current.dataAgeMin)) {
    return fail("Only an administrator can simulate a failure or old data.");
  }
  const error = validateAppSettings(next);
  if (error) return fail(error);
  const detail = changes(current, next);
  if (!detail) return ok("No changes.");
  transaction(db(), () => {
    repo.setSetting(`app:${appId}`, next, actor.name);
    log(actor, "settings", "Changed connection", appId, detail);
  });
  return ok("Connection saved.");
}

/** Simulated test: a healthy connection refreshes its data, a broken one reports why. */
export function testApp(actor: Actor, appId: string): Result {
  const owner = appOwner(appId);
  const model = loadModel();
  if (!owner || !canTestApp(actor, model.permissions, owner)) return fail("You cannot test this connection.");
  const current = model.settings.apps[appId];
  const status = appStatus(current);
  const name = getAgent(owner).apps.find((a) => a.id === appId)!.name;
  transaction(db(), () => {
    if (status === "connected" || status === "stale") {
      if (status === "stale") repo.setSetting(`app:${appId}`, { ...current, dataAgeMin: 0 }, actor.name);
      repo.setSetting(`sync:${appId}`, new Date().toISOString(), actor.name);
    }
    log(actor, "settings", "Tested connection", name, `Result: ${status}`);
  });
  if (status === "disabled") return fail(`${name}: the connection is turned off.`);
  if (status === "down") return fail(`${name}: no response (simulated failure).`);
  return ok(status === "stale" ? `${name}: connected and data refreshed.` : `${name}: connected.`);
}

export function saveAlerts(actor: Actor, next: AlertSettings): Result {
  if (!isAdmin(actor)) return fail(NOT_ALLOWED);
  const error = validateAlertSettings(next);
  if (error) return fail(error);
  const current = loadModel().alerts;
  const detail = changes(current, next);
  if (!detail) return ok("No changes.");
  transaction(db(), () => {
    repo.setSetting("alerts", next, actor.name);
    log(actor, "settings", "Changed alerts", "Alerts and escalation", detail);
  });
  return ok("Alert settings saved.");
}

export function savePermissions(actor: Actor, next: PermissionMatrix): Result {
  if (!isAdmin(actor)) return fail(NOT_ALLOWED);
  const error = validateMatrix(next);
  if (error) return fail(error);
  const current = loadModel().permissions;
  transaction(db(), () => {
    repo.setSetting("permissions", next, actor.name);
    log(actor, "access", "Changed permissions", "Permission levels", changes(current, next));
  });
  return ok("Permissions saved.");
}

export function restoreGlobal(actor: Actor, key: "alerts" | "permissions"): Result {
  if (!isAdmin(actor)) return fail(NOT_ALLOWED);
  transaction(db(), () => {
    repo.deleteSetting(key);
    log(actor, key === "alerts" ? "settings" : "access", "Restored defaults", key);
  });
  return ok("Defaults restored.");
}
