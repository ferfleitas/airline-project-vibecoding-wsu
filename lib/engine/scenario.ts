import a31 from "../../data/seed/a31.json";
import workbook from "../../data/seed/workbook.json";
import { buildComms } from "./agents/comms";
import { buildCrew } from "./agents/crew";
import { buildCustomer } from "./agents/customer";
import { buildFinance } from "./agents/finance";
import { buildLegal } from "./agents/legal";
import { buildLogistics } from "./agents/logistics";
import { buildMaintenance } from "./agents/maintenance";
import { buildNetwork } from "./agents/network";
import { buildOperations } from "./agents/operations";
import { buildOrchestrator } from "./agents/orchestrator";
import { buildSafety } from "./agents/safety";
import { buildWeather } from "./agents/weather";
import { AGENTS, agentName } from "./catalog";
import { FACTS, clockAfter, count, effectiveAutonomy, type Context, type Contribution } from "./context";
import { orchestrate } from "./orchestrate";
import { resolveSettings, type EngineSettings } from "./settings";
import { agentStates, isDown, type AgentStates } from "./status";
import type { AgentId, Issue, Scenario } from "./types";

const MODULES: Record<AgentId, (ctx: Context) => Contribution> = {
  orchestrator_agent: buildOrchestrator,
  sw_operations_agent: buildOperations,
  crew_scheduling_agent: buildCrew,
  maintenance_agent: buildMaintenance,
  safety_agent: buildSafety,
  legal_agent: buildLegal,
  customer_service_agent: buildCustomer,
  finance_agent: buildFinance,
  weather_atc_feed: buildWeather,
  airport_logistics_agent: buildLogistics,
  network_planning_agent: buildNetwork,
  communications_agent: buildComms,
};

/** One issue per agent that is not fully online. */
function statusIssues(states: AgentStates): Issue[] {
  return AGENTS.filter((a) => states[a.id].status !== "online").map((a) => {
    const { status, reasons } = states[a.id];
    const severe = a.hardBlock && status !== "degraded";
    return {
      id: `iss-agent-${a.id}`,
      severity: severe ? "critical" : "high",
      priority: severe ? "P1" : "P2",
      title: `${agentName(a.id)} agent is ${status}`,
      detail: reasons.join(" "),
      agentId: a.id,
      suggestion: a.failureMode,
      visibleTo: [...new Set(["coo" as const, a.departmentId])],
      decisionId: null,
    };
  });
}

/** Pure function: the same settings always give the same scenario. */
export function buildScenario(settings: EngineSettings = resolveSettings()): Scenario {
  const ctx: Context = { settings, params: settings.params };
  const states = agentStates(settings);
  const parts = AGENTS.map((a) => ({ agentId: a.id, ...MODULES[a.id](ctx) }));

  const decisions = parts.flatMap((p) => p.decisions ?? []).map((d) => orchestrate(d, ctx, states));

  // Decision window: the fuel left after the recommended option must still cover the flight to it.
  for (const d of decisions) {
    if (d.id !== "dec-a31-airborne") continue;
    const best = d.options.find((o) => o.id === d.recommendedOptionId);
    if (best?.flightMinutes != null) {
      d.deadlineMinutes = ctx.params.fuelFlexMinutes - best.flightMinutes;
      d.deadline = `Decide before about ${clockAfter(d.deadlineMinutes)}: after that the fuel only covers the flight with no reserve.`;
    }
  }

  // An agent that is down publishes nothing new.
  const live = parts.filter((p) => !isDown(states[p.agentId]));
  const issues = [...statusIssues(states), ...live.flatMap((p) => p.issues ?? [])];
  const activity = live
    .flatMap((p) => p.activity ?? [])
    .map((a) => ({ ...a, held: effectiveAutonomy(settings, a.agentId, a.action) !== "ai_executes" }))
    .sort((a, b) => a.at.localeCompare(b.at));

  // Maintenance fails closed: with no live status, every flagged aircraft stays blocked.
  const mxDown = isDown(states.maintenance_agent);
  const aircraft = parts
    .flatMap((p) => p.aircraft ?? [])
    .map((a) =>
      mxDown
        ? { ...a, blocked: true, blockReason: `Maintenance agent is ${states.maintenance_agent.status}: status unknown, departure blocked.` }
        : a,
    );

  return {
    id: "mci-ground-stop-wed-1220",
    title: "MCI ground stop · Wednesday 12:20 (CDT)",
    clock: "Wednesday 12:20 CDT",
    summary: `MCI is under a ground stop with unknown reopening. A31 is airborne with ${FACTS.passengers} passengers and crew ${FACTS.crewId}.`,
    orchestratorOnline: !isDown(states.orchestrator_agent),
    issues,
    decisions,
    aircraft,
    activity,
    indicators: workbook.dashboard.map((d) => ({ label: d.label, value: count(Number(d.value)) })),
    conflicts: a31.conflicts.map((c) => ({ topic: c.topic, readings: c.readings.map((r) => ({ source: r.source, value: r.value })) })),
  };
}
