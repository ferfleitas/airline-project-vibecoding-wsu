import workbook from "../../../data/seed/workbook.json";
import { FACTS, check, dashboardValue, option, type Context, type Contribution } from "../context";
import type { Check, Verdict } from "../types";
import type { A31Choice } from "./operations";

/** Remaining crew duty after carrying out one A31 choice. */
export function dutyLeft(ctx: Context, choice: A31Choice): number {
  const duty = ctx.params.crewDutyMinutes;
  if (choice.kind === "hold") return duty - ctx.params.holdWaitMinutes;
  if (choice.kind === "continue") return duty;
  return duty - ctx.params[`alt_${choice.field.code}`] - ctx.params.groundMinutesAfterDiversion;
}

function dutyVerdict(ctx: Context, remaining: number): Verdict {
  if (remaining < 0) return "not_viable";
  return remaining < ctx.params.crewRiskMarginMinutes ? "risk" : "ok";
}

export function crewA31(ctx: Context, choice: A31Choice): Check {
  const left = dutyLeft(ctx, choice);
  const duty = ctx.params.crewDutyMinutes;
  let note: string;
  if (choice.kind === "hold") note = `Duty remaining after the hold: ${left} min.`;
  else if (choice.kind === "continue") note = `Crew based at MCI. ${left} min of duty remaining.`;
  else {
    note = `Duty ${duty} − flight ${ctx.params[`alt_${choice.field.code}`]} − ground ${ctx.params.groundMinutesAfterDiversion} = ${left} min${left < 0 ? ": exceeds duty." : "."}`;
  }
  return check("crew_scheduling_agent", dutyVerdict(ctx, left), note);
}

export function buildCrew(): Contribution {
  const reserve = (workbook.reserves as Record<string, string | number>[]).find(
    (r) => r["Location"] === "MCI" && String(r["Resource Type"]).toLowerCase().includes("pilot") && r["Status"] === "Available",
  );
  const reserveId = String(reserve?.["Reserve ID"] ?? "none");
  const note = reserve
    ? `Reserve ${reserveId}: ${reserve["Resource Type"]} at ${reserve["Location"]}, available ${reserve["Available Time"]}, ${reserve["Duty Hrs Available"]} h of duty.`
    : "No pilot reserve is available at MCI in the workbook.";
  const highRisk = dashboardValue("High-risk crews");

  return {
    decisions: [
      {
        id: "dec-crew-reserve",
        title: `Crew ${FACTS.crewId} will be out of base if A31 diverts`,
        subject: `Crew ${FACTS.crewId} · based at MCI · legality risk HIGH`,
        agentId: "crew_scheduling_agent",
        action: "recommend_reserve_assignment",
        approver: "crew",
        summary: "An MCI reserve can cover the next leg. The reserve's qualification is not verified yet.",
        options: [
          option("assign_reserve", `Assign reserve ${reserveId} to the next leg`, note, "Reserve cost not estimated.", [
            check("crew_scheduling_agent", reserve ? "ok" : "not_viable", note),
            check("safety_agent", "unknown", "Reserve qualification and restrictions not verified."),
          ]),
          option("keep_crew", `Keep ${FACTS.crewId} and wait`, "The crew ends up out of base if A31 diverts.", "No direct cost.", [
            check("crew_scheduling_agent", "risk", "Crew out of base after a diversion (base MCI)."),
            check("safety_agent", "ok", "No immediate operating risk."),
          ]),
        ],
        assumptions: ["Reserve qualification and restrictions not verified (crew rule)."],
        visibleTo: ["coo", "crew", "operations", "safety"],
      },
    ],
    issues: [
      {
        id: "iss-crew-legality",
        severity: "high",
        priority: "P1",
        title: `Crew ${FACTS.crewId}: HIGH legality risk`,
        detail: "Based at MCI, 7 h minimum rest. A diversion leaves the crew out of base.",
        agentId: "crew_scheduling_agent",
        suggestion: `Assign reserve ${reserveId} to the next leg.`,
        visibleTo: ["coo", "crew", "operations"],
        decisionId: "dec-crew-reserve",
      },
      {
        id: "iss-crew-risk",
        severity: "high",
        priority: "P2",
        title: `${highRisk} high-risk crews in the network`,
        detail: "Duty close to the limit or high legality risk.",
        agentId: "crew_scheduling_agent",
        suggestion: "Review duty before assigning reserves. Never extend duty.",
        visibleTo: ["coo", "crew"],
        decisionId: null,
      },
    ],
    activity: [
      {
        id: "act-duty",
        agentId: "crew_scheduling_agent",
        action: "project_duty_expiry_for_each_option",
        at: "12:22",
        description: `Projected duty for crew ${FACTS.crewId} on every A31 option.`,
        reversible: true,
        visibleTo: ["coo", "crew", "operations"],
      },
    ],
  };
}
