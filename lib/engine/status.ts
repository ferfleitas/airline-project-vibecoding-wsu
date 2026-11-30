import { AGENTS, getAgent } from "./catalog";
import type { AppSettings, EngineSettings } from "./settings";
import type { AgentId, AgentStatus } from "./types";

export type AppStatus = "connected" | "stale" | "down" | "disabled";

export interface AgentState {
  status: AgentStatus;
  reasons: string[];
}

export type AgentStates = Record<AgentId, AgentState>;

export function appStatus(app: AppSettings): AppStatus {
  if (!app.enabled) return "disabled";
  if (app.failed) return "down";
  if (app.dataAgeMin > app.maxAgeMin) return "stale";
  return "connected";
}

/**
 * Agent status from its settings and connections:
 * disabled by an admin, offline when a connection is missing or an outage is
 * simulated, degraded when data is older than allowed.
 */
export function agentState(agentId: AgentId, settings: EngineSettings): AgentState {
  const config = settings.agents[agentId];
  if (!config.enabled) return { status: "disabled", reasons: ["Turned off by an administrator."] };

  const reasons: string[] = [];
  let missing = config.outage;
  let stale = false;
  if (config.outage) reasons.push("Simulated agent outage.");

  for (const app of getAgent(agentId).apps) {
    const appSettings = settings.apps[app.id];
    const status = appStatus(appSettings);
    if (status === "down" || status === "disabled") {
      missing = true;
      reasons.push(`${app.name} is ${status}.`);
    } else if (status === "stale") {
      stale = true;
      reasons.push(`${app.name} data is ${appSettings.dataAgeMin} min old (limit ${appSettings.maxAgeMin}).`);
    }
  }
  return { status: missing ? "offline" : stale ? "degraded" : "online", reasons };
}

export function agentStates(settings: EngineSettings): AgentStates {
  return Object.fromEntries(AGENTS.map((a) => [a.id, agentState(a.id, settings)])) as AgentStates;
}

export function isDown(state: AgentState): boolean {
  return state.status === "offline" || state.status === "disabled";
}
