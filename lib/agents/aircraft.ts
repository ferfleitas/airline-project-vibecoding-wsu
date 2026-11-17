import type { AgentReport } from "@/lib/contract";
import { seatContract } from "@/lib/regulatory-engine";
import type { DeskSeed } from "@/lib/seed-types";

export function aircraft(seed: DeskSeed): AgentReport {
  const schedule = seed.a31.scheduleRow;
  const tail = seed.a31.aircraftRow;
  const card = seed.a31.keynoteCard;
  const legs = tail.nextLegs.join("–");
  const seat = seatContract("dispatch");
  return {
    identity: {
      id: "dispatch",
      name: "Dispatch",
      role: "Fuel and alternate constraint",
    },
    inputs: ["Keynote 12:20 fuel line", "Schedule row 31", "Workbook aircraft row A31"],
    rules: [
      `Cites ${seat.ruleIds.join(", ")}. The diversion action itself is human_decides.`,
      "A stated flexibility in minutes is not legal holding fuel.",
      "Without quantity, burn, and the alternate, the latest safe diversion time stays UNKNOWN.",
      "The workbook rotation is network context. It ranks an option only after the option is already legal.",
    ],
    finding: `The keynote gives about ${card.fuelFlexibilityMinutes} minutes of flexibility. The workbook gives fuel at ${tail.fuelPercent}%. Those are not a legal fuel calculation. The schedule files a ${schedule.aircraftType} departing MCI for ${schedule.destinationCode} at ${schedule.departDisplay}, next stop ${schedule.nextCode}. The workbook files a ${tail.type} at ${tail.location}, next legs ${legs}, recovery priority ${tail.recoveryPriority}.`,
    evidence: [
      {
        source: "Keynote",
        ref: "Wednesday 12:20",
        statement: `About ${card.fuelFlexibilityMinutes} minutes of hold or diversion flexibility.`,
      },
      {
        source: "Workbook",
        ref: "Aircraft A31",
        statement: `${tail.type} at ${tail.location}. Fuel ${tail.fuelPercent}%. Next legs ${legs}. Recovery priority ${tail.recoveryPriority}.`,
      },
      {
        source: "Schedule",
        ref: "Row 31",
        statement: `${schedule.aircraftType} ${schedule.aircraftId}, next ${schedule.nextRaw}, priority ${schedule.priority}.`,
      },
    ],
    recommendation: `Latest safe diversion time is UNKNOWN. ${card.fuelFlexibilityMinutes} minutes and ${tail.fuelPercent}% are not dispatch fuel. The ${legs} rotation is context for a later tie-break. This agent does not choose hold, continue, or divert.`,
    authority: seat.authority,
    humanCounterpart: "Dispatcher on duty, with the pilot in command",
    unknowns: [
      "Actual fuel quantity, predicted burn, and alternate fuel",
      "Which aircraft type is on the tail, 737-800 or 737 MAX 8",
      "Whether A31 is airborne from DEN or already at MCI",
    ],
    mapLine: `Fuel is a constraint, not a destination vote. Keynote ${card.fuelFlexibilityMinutes} minutes and workbook ${tail.fuelPercent}% do not produce a legal hold time. Rotation ${legs} waits until an option is legal.`,
  };
}
