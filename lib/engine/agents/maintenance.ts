import workbook from "../../../data/seed/workbook.json";
import { FACTS, check, option, type Context, type Contribution } from "../context";
import type { AircraftFlag, Check } from "../types";
import type { A31Choice } from "./operations";

export function maintenanceA31(choice: A31Choice): Check {
  if (choice.kind === "hold") return check("maintenance_agent", "ok", "No diversion: the aircraft keeps its route. Deadline 10/09 11:15.");
  if (choice.kind === "continue") return check("maintenance_agent", "ok", "MCI station, no diversion.");
  return choice.field.strongStation
    ? check("maintenance_agent", "ok", "Strong station per the keynote. Maintenance capability not verified.")
    : check("maintenance_agent", "unknown", "No maintenance data for this station.");
}

function flags(ctx: Context): AircraftFlag[] {
  const lastBlockedDay = FACTS.operatingDay + ctx.params.maintenanceBlockDays;
  return workbook.extracts.maintenanceCritical.map((a) => {
    const blocked = Number(a.deadline.slice(3, 5)) <= lastBlockedDay;
    return {
      aircraftId: a.aircraftId,
      type: a.type,
      deadline: a.deadline,
      recoveryPriority: a.recoveryPriority,
      blocked,
      blockReason: blocked ? `Maintenance deadline ${a.deadline} is inside the block window.` : null,
    };
  });
}

export function buildMaintenance(ctx: Context): Contribution {
  const aircraft = flags(ctx);
  const blocked = aircraft.filter((a) => a.blocked);
  const watch = aircraft.filter((a) => !a.blocked);
  const list = (rows: AircraftFlag[]) => rows.map((a) => `${a.aircraftId} (${a.deadline})`).join(", ") || "None.";
  const urgent = blocked.filter((a) => a.recoveryPriority === "P1").map((a) => a.aircraftId);

  return {
    aircraft,
    decisions: [
      {
        id: "dec-mx-reposition",
        title: "Order of work for maintenance-critical aircraft",
        subject: `${aircraft.length} aircraft · ${blocked.length} blocked from next departure`,
        agentId: "maintenance_agent",
        action: "recommend_repositioning_to_maintenance_base",
        approver: "maintenance",
        summary: "Choose which aircraft get inspection capacity first.",
        options: [
          option("p1_first", `Inspect top-priority aircraft first${urgent.length ? ` (${urgent.join(", ")})` : ""}`, "Protects the most important rotations.", "Not estimated.", [
            check("maintenance_agent", "ok", "Follows deadlines inside each priority group."),
            check("network_planning_agent", "ok", "Protects top-priority rotations."),
            check("crew_scheduling_agent", "unknown", "Ferry crew availability not checked."),
          ]),
          option("deadline_first", "Inspect strictly by earliest deadline", "Lowest risk of missing a deadline.", "Not estimated.", [
            check("maintenance_agent", "ok", "No deadline is passed over."),
            check("network_planning_agent", "risk", "Top-priority rotations may wait behind normal-priority aircraft."),
          ]),
        ],
        assumptions: ["Mechanic availability is not in the sources."],
        visibleTo: ["coo", "maintenance", "network"],
      },
    ],
    issues: [
      {
        id: "iss-mx-blocked",
        severity: "critical",
        priority: "P1",
        title: `${blocked.length} aircraft blocked from their next departure`,
        detail: list(blocked),
        agentId: "maintenance_agent",
        suggestion: "Maintenance inspects each aircraft and clears the block.",
        visibleTo: ["coo", "maintenance"],
        decisionId: null,
      },
      {
        id: "iss-mx-watch",
        severity: "medium",
        priority: "P3",
        title: `${watch.length} aircraft on watch`,
        detail: list(watch),
        agentId: "maintenance_agent",
        suggestion: "Schedule inspection before the deadline.",
        visibleTo: ["coo", "maintenance"],
        decisionId: null,
      },
    ],
    activity: [
      {
        id: "act-mx",
        agentId: "maintenance_agent",
        action: "flag_critical_aircraft",
        at: "12:20",
        description: `Flagged ${aircraft.length} critical aircraft and blocked ${blocked.length} until inspection.`,
        reversible: true,
        visibleTo: ["coo", "maintenance"],
      },
    ],
  };
}
