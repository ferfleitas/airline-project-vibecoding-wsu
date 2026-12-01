import { describe, expect, it } from "vitest";
import { AGENTS, DEPARTMENTS, getAgent } from "../lib/engine/catalog";
import { buildScenario } from "../lib/engine/scenario";
import { scenarioTime } from "../lib/engine/clock";
import { flightBoard } from "../lib/engine/flights";
import {
  allowedAutonomy,
  defaultAgentSettings,
  defaultAppSettings,
  resolveSettings,
  validateAgentSettings,
  validateAppSettings,
  validateParam,
  type Overrides,
} from "../lib/engine/settings";
import { defaultAlertSettings, validateAlertSettings } from "../lib/engine/alerts";
import type { AgentId, Scenario } from "../lib/engine/types";

const build = (overrides: Overrides = {}) => buildScenario(resolveSettings(overrides));
const decision = (s: Scenario, id: string) => s.decisions.find((d) => d.id === id)!;
const A31 = "dec-a31-airborne";
const off = (id: AgentId) => ({ [`agent:${id}`]: { enabled: false } });
const firstApp = (id: AgentId) => getAgent(id).apps[0];

describe("catalog", () => {
  it("connects one agent to each of the 12 departments", () => {
    expect(DEPARTMENTS).toHaveLength(12);
    expect(new Set(AGENTS.map((a) => a.id)).size).toBe(12);
  });

  it("gives every agent at least one connection to monitor", () => {
    for (const agent of AGENTS) expect(agent.apps.length, agent.id).toBeGreaterThan(0);
  });

  it("links every suggestion and activity to an action in the spec", () => {
    const scenario = build();
    for (const item of [...scenario.decisions, ...scenario.activity]) {
      expect(getAgent(item.agentId).actions.map((a) => a.name), `${item.id}`).toContain(item.action);
    }
  });

  it("requires a person for external actions (recommend-only)", () => {
    const hold = getAgent("customer_service_agent").actions.find((a) => a.name === "hold_hotel_rooms_preventively")!;
    expect(hold.autonomy).toBe("ai_recommends");
    expect(decision(build(), "dec-hotel-hold").autonomy).not.toBe("ai_executes");
  });

  it("gives every department except Weather at least one suggestion to decide", () => {
    const approvers = new Set(build().decisions.map((d) => d.approver));
    for (const d of DEPARTMENTS) expect(approvers.has(d.id), d.id).toBe(d.id !== "weather");
  });
});

describe("scenario", () => {
  it("is deterministic and all agents are online by default", () => {
    expect(build()).toEqual(build());
    expect(build().issues.some((i) => i.id.startsWith("iss-agent-"))).toBe(false);
  });

  it("blocks stations the fuel cannot reach, and unblocks them with more fuel", () => {
    const den = (s: Scenario) => decision(s, A31).options.find((o) => o.id === "divert_DEN")!;
    expect(den(build()).blocked).toBe(true);
    expect(den(build({ "param:fuelFlexMinutes": 200, "param:crewDutyMinutes": 400 })).blocked).toBe(false);
  });

  it("changes verdicts when a risk margin changes", () => {
    const verdict = (s: Scenario) =>
      decision(s, A31).options.find((o) => o.id === "divert_OMA")!.checks.find((c) => c.agentId === "safety_agent")!.verdict;
    expect(verdict(build())).toBe("ok");
    expect(verdict(build({ "param:fuelRiskMarginMinutes": 30 }))).toBe("risk");
  });

  it("moves the maintenance block window", () => {
    const blocked = (s: Scenario) => s.aircraft.filter((a) => a.blocked).length;
    expect(blocked(build())).toBe(6);
    expect(blocked(build({ "param:maintenanceBlockDays": 1 }))).toBe(12);
  });

  it("raises the finance suggestion only above the spend threshold", () => {
    expect(decision(build(), "dec-finance-threshold")).toBeDefined();
    expect(decision(build({ "param:spendAlertThreshold": 1000000 }), "dec-finance-threshold")).toBeUndefined();
  });

  it("sends a suggestion to the COO when its action is set to 'person decides'", () => {
    const d = decision(
      build({ "agent:crew_scheduling_agent": { autonomy: { recommend_reserve_assignment: "human_decides" } } }),
      "dec-crew-reserve",
    );
    expect(d.approver).toBe("coo");
    expect(d.autonomy).toBe("human_decides");
  });

  it("holds an activity for approval when its action is tightened", () => {
    const s = build({ "agent:customer_service_agent": { autonomy: { rank_passengers_by_priority_order: "ai_recommends" } } });
    expect(s.activity.find((a) => a.id === "act-rank")!.held).toBe(true);
  });
});

describe("consistency with the 12:20 decision clock", () => {
  const blockedIds = (s: Scenario) => new Set(s.aircraft.filter((a) => a.blocked).map((a) => a.aircraftId));

  it("counts only departures that have not left as held", () => {
    const s = build();
    const held = flightBoard(blockedIds(s)).filter((f) => f.status === "held").length;
    expect(held).toBe(26);
    expect(decision(s, "dec-ops-delays").title).toMatch(new RegExp(`^${held} MCI departures held`));
  });

  it("offers only flights still on the ground for consolidation", () => {
    expect(decision(build(), "dec-consolidation").title).toBe("Consolidate 1 low-priority flight");
  });

  it("shows every blocked aircraft on the flight board, departed or not", () => {
    const s = build();
    const marked = flightBoard(blockedIds(s)).filter((f) => f.maintenanceBlocked);
    expect(marked).toHaveLength(blockedIds(s).size);
    expect(marked.every((f) => f.status === "arrived" || f.status === "airborne")).toBe(true);
    expect(marked.every((f) => f.note.includes("next departure"))).toBe(true);
  });

  it("flags a recommendation under the confidence threshold", () => {
    expect(decision(build(), A31).lowConfidence).toBe(true);
    const unranked = build(off("orchestrator_agent"));
    expect(unranked.decisions.every((d) => !d.lowConfidence)).toBe(true);
  });

  it("starts the scenario clock at Wednesday 12:20 CDT and runs it forward", () => {
    const startedAt = "2026-01-05T09:00:00.000Z";
    const at = (minutes: number) => scenarioTime(startedAt, Date.parse(startedAt) + minutes * 60_000).toISOString();
    expect(at(0)).toBe("2026-10-07T17:20:00.000Z");
    expect(at(23)).toBe("2026-10-07T17:43:00.000Z");
    expect(at(-5)).toBe("2026-10-07T17:20:00.000Z");
  });
});

describe("degraded and offline agents", () => {
  it("fails closed when a hard-block agent is off", () => {
    const d = decision(build(off("crew_scheduling_agent")), "dec-crew-reserve");
    expect(d.options.every((o) => o.blocked && o.blockedBy.includes("crew_scheduling_agent"))).toBe(true);
    expect(d.recommendedOptionId).toBeNull();
  });

  it("treats a failed connection as an offline agent and raises an alert", () => {
    const app = firstApp("legal_agent");
    const s = build({ [`app:${app.id}`]: { failed: true } });
    expect(s.issues.find((i) => i.id === "iss-agent-legal_agent")?.severity).toBe("critical");
    expect(decision(s, "dec-legal-rights").options.every((o) => o.blocked)).toBe(true);
  });

  it("stops human decisions when Safety is off", () => {
    const s = build(off("safety_agent"));
    expect(decision(s, A31).options.every((o) => o.blocked)).toBe(true);
    expect(decision(s, "dec-comms-message").options.every((o) => o.blocked)).toBe(true);
  });

  it("never turns a missing check into OK", () => {
    const d = decision(build(off("finance_agent")), A31);
    expect(d.options.flatMap((o) => o.checks).filter((c) => c.agentId === "finance_agent").every((c) => c.verdict === "unknown")).toBe(true);
  });

  it("lowers confidence and escalates on stale data", () => {
    const app = firstApp("customer_service_agent");
    const fresh = decision(build(), "dec-pax-reaccommodation");
    const stale = decision(build({ [`app:${app.id}`]: { dataAgeMin: 999 } }), "dec-pax-reaccommodation");
    expect(stale.confidence).toBeLessThan(fresh.confidence);
    expect(stale.escalationReason).toBeTruthy();
  });

  it("stops ranking when the orchestrator is offline", () => {
    const s = build(off("orchestrator_agent"));
    expect(s.orchestratorOnline).toBe(false);
    expect(s.decisions.every((d) => d.recommendedOptionId === null)).toBe(true);
  });

  it("keeps all flagged aircraft blocked when Maintenance is offline", () => {
    expect(build(off("maintenance_agent")).aircraft.every((a) => a.blocked)).toBe(true);
  });
});

describe("locks", () => {
  it("only allows stricter autonomy and keeps blocks automatic", () => {
    const safety = defaultAgentSettings("safety_agent");
    safety.autonomy.block_recommendation_with_reason = "ai_recommends";
    expect(validateAgentSettings("safety_agent", safety)).toMatch(/G3/);

    const crew = defaultAgentSettings("crew_scheduling_agent");
    crew.autonomy.recommend_reserve_assignment = "ai_executes";
    expect(validateAgentSettings("crew_scheduling_agent", crew)).not.toBeNull();
    for (const agent of AGENTS) {
      for (const action of agent.actions) expect(allowedAutonomy(action)[0]).toBe(action.autonomy);
    }
  });

  it("ignores a stored value that is looser than the spec", () => {
    const s = build({ "agent:crew_scheduling_agent": { autonomy: { recommend_reserve_assignment: "ai_executes" } } });
    expect(decision(s, "dec-crew-reserve").autonomy).toBe("ai_recommends");
  });

  it("keeps the dashboard channel and rejects channels outside the spec", () => {
    const base = defaultAgentSettings("crew_scheduling_agent");
    expect(validateAgentSettings("crew_scheduling_agent", { ...base, channels: { crew_dashboard: false } })).not.toBeNull();
    expect(validateAgentSettings("crew_scheduling_agent", { ...base, channels: { telegram: true } })).toMatch(/G17/);
  });

  it("enforces parameter ranges and a reason for source values", () => {
    expect(validateParam("confidenceThreshold", 0.5, "x")).not.toBeNull();
    expect(validateParam("fuelFlexMinutes", 70, "")).toMatch(/reason/);
    expect(validateParam("fuelFlexMinutes", 70, "Confirmed by dispatch")).toBeNull();
    expect(validateParam("holdWaitMinutes", NaN, "")).not.toBeNull();
    expect(validateAppSettings({ ...defaultAppSettings(firstApp("legal_agent").id), maxAgeMin: 0 })).not.toBeNull();
  });

  it("protects alert rules", () => {
    expect(validateAlertSettings(defaultAlertSettings())).toBeNull();
    const noPager = defaultAlertSettings();
    noPager.channels.P1 = ["dashboard"];
    expect(validateAlertSettings(noPager)).toMatch(/pager/i);
    const noBackup = defaultAlertSettings();
    noBackup.departments.crew.backupName = " ";
    expect(validateAlertSettings(noBackup)).toMatch(/G20/);
    const order = defaultAlertSettings();
    order.ackSeconds.P2 = 60;
    expect(validateAlertSettings(order)).not.toBeNull();
  });
});
