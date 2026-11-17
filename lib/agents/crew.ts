import type { AgentReport } from "@/lib/contract";
import { seatContract } from "@/lib/regulatory-engine";
import { dutyLabel, type DeskSeed } from "@/lib/seed-types";

export function crew(seed: DeskSeed): AgentReport {
  const card = seed.a31.keynoteCard;
  const row = seed.a31.crewRow;
  const stlHotels = seed.station.stlHotelRows.length;
  const seat = seatContract("crew");
  return {
    identity: {
      id: "crew",
      name: "Crew",
      role: "Hard block on duty",
    },
    inputs: ["Keynote 12:20 duty", "Workbook crew C31", "Hotel inventory"],
    rules: [
      `Cites ${seat.ruleIds.join(", ")}.`,
      "A weather delay does not reset the duty clock.",
      "Do not clear an option when the clocks disagree or Table B is not loaded.",
      "Do not block an option unless the projected duty actually exceeds the limit.",
      "Do not plan an FDP extension. That is a human review.",
      "The workbook rest figure is not the federal rest check.",
    ],
    finding: `The keynote gives the crew ${card.dutyRemaining} remaining. Workbook crew ${row.id} is based at ${row.base}, currently filed at ${row.location}, legality ${row.legality}. Pilots ${row.pilots} have ${dutyLabel(row.pilotDutyHours)} remaining. Flight attendants ${row.flightAttendants} have ${dutyLabel(row.faDutyHours)} remaining. Workbook minimum rest is ${row.minimumRestHours} hours. Hotel if cancelled: ${row.hotelIfCancelled}. Deadhead planned: ${row.deadhead}. STL hotel rows in the workbook: ${stlHotels}.`,
    evidence: [
      {
        source: "Keynote",
        ref: "Wednesday 12:20",
        statement: `Crew duty remaining ${card.dutyRemaining}.`,
      },
      {
        source: "Workbook",
        ref: "Crew C31",
        statement: `Base ${row.base}. Pilot ${dutyLabel(row.pilotDutyHours)}. Flight attendant ${dutyLabel(row.faDutyHours)}. Minimum rest ${row.minimumRestHours}h. Legality ${row.legality}. Hotel if cancelled: ${row.hotelIfCancelled}.`,
      },
      {
        source: "Workbook",
        ref: "Hotel inventory",
        statement: stlHotels === 0 ? "No hotel row is in STL. The seven hotels are MCI-area properties." : `${stlHotels} STL hotel rows are on the sheet.`,
      },
    ],
    recommendation: `Does not block, and does not clear, any option. The duty clocks disagree, so exceedance is not shown. No extension is planned. Workbook rest of ${row.minimumRestHours} hours is not the federal rest check. A missing STL hotel is not, by itself, a duty exceedance. Base ${row.base} is a note if the aircraft returns to DEN, not a federal block.`,
    authority: seat.authority,
    humanCounterpart: "Crew scheduling duty manager",
    unknowns: [
      "Which duty clock is binding: keynote 4:20, pilot 6.0h, or flight attendant 3.3h",
      "14 CFR 117.13 Table B, which this desk does not hardcode",
      "Where C31 would rest if the aircraft lands at STL",
    ],
    mapLine: `Hard block. Keynote ${card.dutyRemaining} versus ${row.id} pilot ${dutyLabel(row.pilotDutyHours)} and flight attendant ${dutyLabel(row.faDutyHours)}. Cannot clear the flight. Workbook rest ${row.minimumRestHours}h is not the federal check.`,
  };
}
