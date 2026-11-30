import schedule from "../../data/seed/schedule.json";
import { FACTS } from "./context";

export type FlightStatus = "arrived" | "airborne" | "held" | "blocked" | "decision" | "scheduled";

export const FLIGHT_STATUS_LABEL: Record<FlightStatus, string> = {
  arrived: "Arrived",
  airborne: "In the air",
  held: "Held by ground stop",
  blocked: "Blocked: maintenance",
  decision: "Needs a decision",
  scheduled: "Scheduled later",
};

/**
 * Assumption: the sources give departure times but no flight times. These typical block times
 * from MCI, in minutes, only decide whether a departed flight is still in the air or has landed.
 */
const BLOCK_MINUTES: Record<string, number> = {
  MDW: 85, DEN: 115, LAS: 180, DAL: 90, BWI: 140, PHX: 170, MCO: 160, HOU: 110, STL: 60, BNA: 80,
  ATL: 120, AUS: 115, TPA: 155, LAX: 210, LGA: 145, CUN: 195, MSY: 115, SAN: 200,
};
const DEFAULT_BLOCK = 120;

export interface FlightRow {
  number: number;
  aircraftId: string;
  aircraftType: string;
  destination: string;
  departLabel: string;
  arriveLabel: string;
  passengers: number;
  crew: string;
  /** Source recovery priority, P1 to P4. */
  priority: string;
  status: FlightStatus;
  note: string;
  /** True when the arrival time is an estimate. */
  estimated: boolean;
}

function minutesOf(display: string): number {
  const m = display.match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!m) return 0;
  return (Number(m[1]) % 12) * 60 + Number(m[2]) + (m[3].toUpperCase() === "PM" ? 12 * 60 : 0);
}

export function clock(total: number): string {
  const h = Math.floor(total / 60) % 24;
  return `${String(h).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** Every flight in the day's schedule, with its state at the decision clock (Wednesday 12:20 CDT). */
export function flightBoard(blockedAircraft: ReadonlySet<string>): FlightRow[] {
  const now = FACTS.decisionClockMinutes;
  return schedule.flights.map((f) => {
    const depart = minutesOf(f.departDisplay);
    const block = BLOCK_MINUTES[f.destinationCode] ?? DEFAULT_BLOCK;
    const arrive = depart + block;
    let status: FlightStatus;
    let note: string;
    if (f.aircraftId === "A31") {
      status = "decision";
      note = "Airborne toward MCI. The COO must choose: hold, continue or divert.";
    } else if (depart < now) {
      status = arrive > now ? "airborne" : "arrived";
      note = status === "airborne" ? `Landing about ${clock(arrive)} (estimate).` : `Landed about ${clock(arrive)} (estimate).`;
    } else if (blockedAircraft.has(f.aircraftId)) {
      status = "blocked";
      note = "Aircraft cannot depart until maintenance clears it.";
    } else if (depart <= FACTS.impactEnd) {
      status = "held";
      note = "Scheduled inside the ground stop window; will not leave until MCI reopens.";
    } else {
      status = "scheduled";
      note = "After the impact window; may still be affected if reopening slips.";
    }
    return {
      number: f.number,
      aircraftId: f.aircraftId,
      aircraftType: f.aircraftType,
      destination: f.destinationCode,
      departLabel: f.departDisplay,
      arriveLabel: clock(arrive),
      passengers: f.passengers,
      crew: f.crew,
      priority: f.priority ?? "",
      status,
      note,
      estimated: true,
    };
  }).sort((a, b) => minutesOf(a.departLabel) - minutesOf(b.departLabel));
}
