import type { AgentReport } from "@/lib/contract";
import { seatContract } from "@/lib/regulatory-engine";
import type { DeskSeed } from "@/lib/seed-types";

export function passenger(seed: DeskSeed): AgentReport {
  const card = seed.a31.keynoteCard;
  const row = seed.a31.passengerRow;
  const later = seed.a31.laterDen;
  const seat = seatContract("passenger");
  return {
    identity: {
      id: "passenger",
      name: "Passenger",
      role: "Soft recommend on care",
    },
    inputs: ["Keynote 12:20 card", "Workbook passenger row F31", "Later flight capacity for DEN"],
    rules: [
      `Cites ${seat.ruleIds.join(", ")}.`,
      "Do not average the keynote load and the F31 load.",
      "Do not drop assisted passengers to protect the network.",
      "Open the unaccompanied-minor workflow only when that count is above zero.",
      "Later MCI–DEN seats do not help passengers who are already back in Denver.",
      "This agent does not outrank a hard block.",
    ],
    finding: `The keynote card shows ${card.passengers} passengers, ${card.connections} connections, and ${card.wheelchairs} wheelchairs. Passenger row ${row.flightId} shows ${row.booked} booked, ${row.connecting} connecting, ${row.wheelchair} wheelchair/service, ${row.unaccompaniedMinors} unaccompanied minors, and ${row.international} international passengers, priority ${row.priority}. Station assistance at a divert field is not in the files.`,
    evidence: [
      {
        source: "Keynote",
        ref: "Wednesday 12:20",
        statement: `${card.passengers} passengers, ${card.connections} connections, ${card.wheelchairs} wheelchairs.`,
      },
      {
        source: "Workbook",
        ref: "Passenger F31",
        statement: `${row.booked} booked, ${row.connecting} connecting, ${row.wheelchair} wheelchair/service, ${row.unaccompaniedMinors} unaccompanied minors, departure ${row.departure}, priority ${row.priority}.`,
      },
      {
        source: "Workbook",
        ref: "Later flight capacity, DEN",
        statement: `${later.openSeats} open seats, ${later.laterFlightsRemaining} later flights remaining, next later ${later.nextLaterDeparture}, recovery ${later.recovery}.`,
      },
    ],
    recommendation: `Keep both wheelchair counts, ${card.wheelchairs} and ${row.wheelchair}. Assistance at the arrival station is unknown, so this agent does not choose a destination. ${row.flightId} lists ${row.unaccompaniedMinors} unaccompanied minors, so that workflow stays closed. No tarmac clock is in the snapshot, so the tarmac timers are not running. Care does not outrank a hard block.`,
    authority: seat.authority,
    humanCounterpart: "Customer service director on duty",
    unknowns: [
      "Which load is on the aircraft, 158 or 123",
      "Which connection count is current, 42 or 23",
      "Which wheelchair count is current, 3 or 2",
      "Whether the arrival station can assist wheelchair passengers",
    ],
    mapLine: `Soft recommend. Keynote ${card.wheelchairs} wheelchairs versus ${row.flightId} ${row.wheelchair}. Assistance is unknown. ${row.unaccompaniedMinors} unaccompanied minors, so that rule stays closed.`,
  };
}
