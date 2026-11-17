import type { AgentReport } from "@/lib/contract";
import { seatContract } from "@/lib/regulatory-engine";
import { dashboardValue, type DeskSeed } from "@/lib/seed-types";

export function maintenance(seed: DeskSeed): AgentReport {
  const tail = seed.a31.aircraftRow;
  const critical = seed.station.maintenanceCritical;
  const oct6 = critical.filter((item) => item.deadline.startsWith("10/06"));
  const dashboardCount = dashboardValue(seed, "Aircraft maintenance critical");
  const oct6List = oct6.map((item) => `${item.aircraftId} ${item.deadline} ${item.recoveryPriority}`).join("; ");
  const seat = seatContract("maintenance");
  return {
    identity: {
      id: "maintenance",
      name: "Maintenance",
      role: "Hard block on airworthiness",
    },
    inputs: ["Workbook aircraft A31", "Workbook maintenance-critical extract", "Recovery dashboard"],
    rules: [
      `Cites ${seat.ruleIds.join(", ")}.`,
      "Block a tail that is past a deadline or an expired deferred item.",
      "A missing MEL record is UNKNOWN, not a clean release.",
      "A lightning or hail report blocks the tail until Maintenance Control clears it.",
      "Do not declare the aircraft airworthy.",
      "Do not vote for a destination.",
    ],
    finding: `A31 maintenance is ${tail.maintenanceStatus} until ${tail.maintenanceDeadline}. The dashboard counts ${dashboardCount} maintenance-critical aircraft. The sheet lists ${critical.length}. ${oct6.length} of those deadlines fall on October 6: ${oct6List}. No MEL deferral record and no lightning or hail report for this tail are in the seed.`,
    evidence: [
      {
        source: "Workbook",
        ref: "Aircraft A31",
        statement: `${tail.maintenanceStatus}. Deadline ${tail.maintenanceDeadline}.`,
      },
      {
        source: "Workbook",
        ref: "Recovery dashboard",
        statement: `${dashboardCount} aircraft maintenance critical.`,
      },
      {
        source: "Workbook",
        ref: "Aircraft sheet, status Maintenance critical",
        statement: oct6List,
      },
    ],
    recommendation: `Does not block A31 for the deadline: status is ${tail.maintenanceStatus} until ${tail.maintenanceDeadline}. Does not clear it either: the MEL record is missing. No lightning or hail flag is raised. This agent does not pick an airport and does not declare the aircraft airworthy. ${dashboardCount} other aircraft stay maintenance-critical.`,
    authority: seat.authority,
    humanCounterpart: "Maintenance control",
    unknowns: [
      "The MEL deferral record for A31",
      "Whether any October 6 deadline moves if the ground stop runs past tonight",
    ],
    mapLine: `Hard block, not a destination vote. A31 is ${tail.maintenanceStatus} until ${tail.maintenanceDeadline.replace("10/09", "Oct 9")}, so the deadline does not block. The MEL record is missing. ${dashboardCount} other aircraft are maintenance-critical.`,
  };
}
