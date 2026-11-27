import { guardApi } from "@/lib/auth/guard";
import { SCENARIO_PRESETS } from "@/data/mock/scenarios";
import { recordActivity, updateMockState } from "@/lib/mock/store";
import {fail, readObject, errorText} from "@/lib/mock/api";
import { BASELINE_SCENARIO } from "@/data/mock/defaults";
import type { ImpactLevel, ResourceLevel, Scenario, Severity, WeatherLevel } from "@/lib/mock/types";
import { readExecution } from "@/lib/agent-store";
import {} from "@/lib/mock/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const SEVERITY: Severity[] = ["Low", "Medium", "High", "Critical"];
const WEATHER: WeatherLevel[] = ["Normal", "Marginal", "Severe"];
const RESOURCE: ResourceLevel[] = ["Available", "Limited", "Unavailable"];
const IMPACT: ImpactLevel[] = ["Low", "Medium", "High"];

/** Apply a preset (presetId) or explicit field values. Unknown values are rejected. */
export async function PUT(request: Request) {
  const guard = await guardApi("scenario:manage");
  if (!guard.ok) return guard.response;
  if (readExecution().paused) return fail(409, "Agents are paused. Resume them before changing the scenario.");
  const body = await readObject(request);
  if (!body) return fail(400, "Send a JSON object");

  try {
    const next = updateMockState((state) => {
      const preset = typeof body.presetId === "string" ? SCENARIO_PRESETS.find((item) => item.presetId === body.presetId) : undefined;
      const base: Scenario = preset ? { ...preset, appliedAt: new Date().toISOString() } : { ...state.scenario, presetId: "custom", name: "Custom scenario", appliedAt: new Date().toISOString() };
      const pick = <T extends string>(key: keyof Scenario, allowed: readonly T[], current: T): T => {
        const value = body[key as string];
        if (value === undefined) return current;
        if (typeof value !== "string" || !allowed.includes(value as T)) throw new Error(`${String(key)} must be one of ${allowed.join(", ")}`);
        return value as T;
      };
      const flightId = body.flight ?? base.flight;
      if (typeof flightId !== "string" || !state.flights.some((item) => item.id === flightId)) throw new Error("Unknown flight");
      const maint = body.maintenanceIssue ?? base.maintenanceIssue;
      if (typeof maint !== "boolean") throw new Error("maintenanceIssue must be true or false");
      state.scenario = {
        ...base,
        flight: flightId,
        severity: pick("severity", SEVERITY, base.severity),
        weather: pick("weather", WEATHER, base.weather),
        aircraft: pick("aircraft", RESOURCE, base.aircraft),
        crew: pick("crew", RESOURCE, base.crew),
        passengerImpact: pick("passengerImpact", IMPACT, base.passengerImpact),
        maintenanceIssue: maint,
      };
      if (typeof body.name === "string" && body.name.trim()) state.scenario.name = body.name.trim().slice(0, 80);
      // A new scenario starts with no recorded decisions on its recommendations.
      state.decisions = {};
      recordActivity(state, { actorId: guard.session.user.id, departmentId: "all", action: "Scenario applied", target: state.scenario.name, detail: `${state.scenario.flight} · severity ${state.scenario.severity}` });
    });
    return Response.json({ scenario: next.scenario });
  } catch (error) {
    return fail(400, errorText(error, "Scenario could not be applied"));
  }
}

export async function DELETE() {
  const guard = await guardApi("scenario:manage");
  if (!guard.ok) return guard.response;
  const next = updateMockState((state) => {
    state.scenario = { ...structuredClone(BASELINE_SCENARIO), appliedAt: new Date().toISOString() };
    state.decisions = {};
    recordActivity(state, { actorId: guard.session.user.id, departmentId: "all", action: "Scenario reset", target: "Baseline", detail: "Decisions cleared" });
  });
  return Response.json({ scenario: next.scenario });
}
