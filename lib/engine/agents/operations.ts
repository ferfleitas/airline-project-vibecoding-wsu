import schedule from "../../../data/seed/schedule.json";
import { ALTERNATES, type AlternateField } from "../settings";
import { FACTS, check, option, type Context, type Contribution } from "../context";
import type { Check, OptionDraft, Verdict } from "../types";
import { customerA31 } from "./customer";
import { crewA31 } from "./crew";
import { financeA31 } from "./finance";
import { legalA31 } from "./legal";
import { logisticsA31 } from "./logistics";
import { maintenanceA31 } from "./maintenance";
import { safetyA31 } from "./safety";
import { weatherA31 } from "./weather";

export type A31Choice = { kind: "hold" } | { kind: "continue" } | { kind: "divert"; field: AlternateField };

export function fuelMargin(ctx: Context, choice: A31Choice): number {
  const fuel = ctx.params.fuelFlexMinutes;
  if (choice.kind === "hold") return fuel - ctx.params.holdWaitMinutes;
  if (choice.kind === "continue") return fuel;
  return fuel - ctx.params[`alt_${choice.field.code}`];
}

export function fuelVerdict(ctx: Context, margin: number): Verdict {
  if (margin < 0) return "not_viable";
  return margin < ctx.params.fuelRiskMarginMinutes ? "risk" : "ok";
}

function dispatchCheck(ctx: Context, choice: A31Choice): Check {
  const margin = fuelMargin(ctx, choice);
  if (choice.kind === "continue") {
    return check("sw_operations_agent", "unknown", "Landing at MCI depends on ATC clearance. No clearance is in the sources.");
  }
  if (choice.kind === "hold") {
    const verdict: Verdict = margin < 0 ? "not_viable" : "risk";
    return check("sw_operations_agent", verdict, `After holding ${ctx.params.holdWaitMinutes} min, ${margin} min of fuel remain. The margin runs out before reopening is known.`);
  }
  return check(
    "sw_operations_agent",
    fuelVerdict(ctx, margin),
    margin < 0 ? `Not reachable: ${-margin} min of fuel short.` : `${margin} min margin with ${ctx.params.fuelFlexMinutes} min declared.`,
  );
}

function a31Option(ctx: Context, choice: A31Choice): OptionDraft {
  const checks = [
    dispatchCheck(ctx, choice),
    crewA31(ctx, choice),
    safetyA31(ctx, choice),
    legalA31(ctx, choice),
    weatherA31(choice),
    maintenanceA31(choice),
    customerA31(choice),
    logisticsA31(choice),
    financeA31(ctx, choice),
  ];
  const margin = fuelMargin(ctx, choice);
  if (choice.kind === "hold") {
    return {
      id: "hold",
      label: "Hold and wait for reopening",
      description: `Hold ${ctx.params.holdWaitMinutes} min (assumption) before deciding again. No reopening time is known.`,
      flightMinutes: null,
      fuelMarginMin: margin,
      cost: "No estimate: holding fuel cost is not in the sources.",
      checks,
    };
  }
  if (choice.kind === "continue") {
    return {
      id: "continue_mci",
      label: "Continue to MCI and wait for reopening",
      description: "Land at MCI when ATC clears it. The ground stop currently holds departures bound for MCI.",
      flightMinutes: 0,
      fuelMarginMin: margin,
      cost: `MCI hotels: ${FACTS.roomsAvailable} rooms available across the city.`,
      checks,
    };
  }
  const minutes = ctx.params[`alt_${choice.field.code}`];
  return {
    id: `divert_${choice.field.code}`,
    label: `Divert to ${choice.field.code} (${choice.field.name})`,
    description: `${minutes} min flight (assumption). ${choice.field.group === "nearby" ? "Nearby alternate" : "Network station"}.`,
    flightMinutes: minutes,
    fuelMarginMin: margin,
    cost: checks.find((c) => c.agentId === "finance_agent")?.note ?? "Cost unavailable.",
    checks,
  };
}

function minutesOfDay(display: string, previous: number): number {
  const match = display.match(/(\d+):(\d+)/);
  if (!match) return previous;
  let total = (Number(match[1]) % 12) * 60 + Number(match[2]);
  while (total < previous) total += 12 * 60;
  return total;
}

function departuresInWindow() {
  let previous = 0;
  return schedule.flights.filter((f) => {
    previous = minutesOfDay(f.departDisplay, previous);
    return previous >= FACTS.impactStart && previous <= FACTS.impactEnd;
  });
}

export function buildOperations(ctx: Context): Contribution {
  const fuel = ctx.params.fuelFlexMinutes;
  const choices: A31Choice[] = [
    { kind: "hold" },
    { kind: "continue" },
    ...ALTERNATES.map((field) => ({ kind: "divert" as const, field })),
  ];
  const viable = ALTERNATES.filter((a) => fuel - ctx.params[`alt_${a.code}`] >= ctx.params.fuelRiskMarginMinutes);
  const strongOut = ALTERNATES.filter((a) => a.strongStation && ctx.params[`alt_${a.code}`] > fuel).map((a) => a.code);
  const atRisk = departuresInWindow();
  const highPriority = atRisk.filter((f) => f.priority === "P1" || f.priority === "P2").length;

  return {
    decisions: [
      {
        id: "dec-a31-airborne",
        title: "A31 airborne toward MCI: hold, continue or divert",
        subject: `Flight A31 · ${FACTS.passengers} passengers · crew ${FACTS.crewId} · top priority`,
        agentId: "sw_operations_agent",
        action: "recommend_hold_continue_divert",
        approver: "coo",
        summary: `Ground stop at MCI since 12:20 with unknown reopening. ${strongOut.length ? `${strongOut.join(", ")} cannot be reached with ${fuel} min of declared fuel.` : `All strong stations are within ${fuel} min of declared fuel.`}`,
        options: choices.map((c) => a31Option(ctx, c)),
        assumptions: [
          "Flight times to alternates are exercise assumptions; they are not in the sources.",
          `${ctx.params.holdWaitMinutes} min hold before executing: assumption.`,
          `Fuel: ${fuel} min. The workbook shows 62% on A31; if that were usable fuel, MDW or DAL might be reachable. Not confirmed.`,
          `Crew duty: ${ctx.params.crewDutyMinutes} min (keynote says 4:20, workbook says 6.0 h pilots and 3.3 h flight attendants).`,
        ],
        visibleTo: ["coo", "operations", "crew", "safety", "legal", "weather", "logistics"],
      },
      {
        id: "dec-ops-delays",
        title: `${atRisk.length} MCI departures inside the impact window`,
        subject: "Departures 11:00–19:00",
        agentId: "sw_operations_agent",
        action: "recommend_delay_or_cancel_flights",
        approver: "operations",
        summary: `${highPriority} of them are top or high priority. Choose how to treat the departure bank while reopening is unknown.`,
        options: [
          option("rolling_delay", "Rolling delay, reviewed every hour", "Delay the bank and review as reopening scenarios change.", "Not estimated.", [
            check("sw_operations_agent", "ok", "Keeps every flight recoverable."),
            check("crew_scheduling_agent", "risk", "Long delays consume crew duty time."),
            check("customer_service_agent", "risk", "Connections are exposed while delays roll."),
          ]),
          option("pre_cancel_low", "Pre-cancel low-priority departures in the window", "Free crews and aircraft for top and high-priority flights.", "Not estimated.", [
            check("sw_operations_agent", "ok", "Reduces pressure on the ramp after reopening."),
            check("customer_service_agent", "risk", "Cancelled passengers need new itineraries."),
            check("network_planning_agent", "unknown", "Next-day aircraft positioning not simulated for this set."),
          ]),
        ],
        assumptions: ["Departure times come from the daily operating schedule."],
        visibleTo: ["coo", "operations", "network"],
      },
    ],
    issues: [
      {
        id: "iss-a31-fuel",
        severity: "critical",
        priority: "P0",
        title: strongOut.length ? "A31 airborne with limited reachable alternates" : "A31 airborne toward a closed airport",
        detail: `Fuel: ${fuel} min. ${strongOut.length ? `Out of reach: ${strongOut.join(", ")}. ` : ""}${viable.length ? `Reachable with margin: ${viable.map((a) => a.code).join(", ")}.` : "No alternate keeps the fuel risk margin."}`,
        agentId: "sw_operations_agent",
        suggestion: "The COO decides in the A31 suggestion. Check actual fuel with the dispatcher.",
        visibleTo: ["coo", "operations", "safety"],
        decisionId: "dec-a31-airborne",
      },
    ],
    activity: [
      {
        id: "act-fuel",
        agentId: "sw_operations_agent",
        action: "compute_latest_safe_decision_time",
        at: "12:21",
        description: `Calculated fuel margins for ${choices.length} A31 options.`,
        reversible: true,
        visibleTo: ["coo", "operations", "safety"],
      },
    ],
  };
}
