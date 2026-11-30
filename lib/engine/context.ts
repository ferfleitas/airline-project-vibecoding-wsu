import a31 from "../../data/seed/a31.json";
import workbook from "../../data/seed/workbook.json";
import { getAgent } from "./catalog";
import type { Params } from "./settings";
import { AUTONOMY_RANK } from "./settings";
import type { EngineSettings } from "./settings";
import type { ActivityDraft, AgentId, AircraftFlag, Autonomy, Check, DecisionDraft, Issue, OptionDraft, Verdict } from "./types";

export interface Context {
  settings: EngineSettings;
  params: Params;
}

/** What one agent module adds to the scenario. */
export interface Contribution {
  decisions?: DecisionDraft[];
  issues?: Issue[];
  activity?: ActivityDraft[];
  aircraft?: AircraftFlag[];
}

/** Autonomy an action has right now: the setting, never looser than the spec. */
export function effectiveAutonomy(settings: EngineSettings, agentId: AgentId, action: string): Autonomy {
  const spec = getAgent(agentId).actions.find((a) => a.name === action)?.autonomy ?? "ai_recommends";
  const chosen = settings.agents[agentId].autonomy[action] ?? spec;
  return AUTONOMY_RANK[chosen] >= AUTONOMY_RANK[spec] ? chosen : spec;
}

export function check(agentId: AgentId, verdict: Verdict, note: string): Check {
  return { agentId, verdict, note };
}

/** An option with no flight or fuel figures. */
export function option(id: string, label: string, description: string, cost: string, checks: Check[]): OptionDraft {
  return { id, label, description, cost, checks, flightMinutes: null, fuelMarginMin: null };
}

export function money(n: number): string {
  return `$${n.toLocaleString("en-US")}`;
}

export function count(n: number): string {
  return n.toLocaleString("en-US");
}

export function dashboardValue(label: string): number {
  return Number(workbook.dashboard.find((d) => d.label === label)?.value ?? 0);
}

/** Facts about A31 and the MCI network that several agents use. */
export const FACTS = {
  passengers: a31.scheduleRow.passengers,
  connections: a31.keynoteCard.connections,
  wheelchairs: a31.keynoteCard.wheelchairs,
  hotelRooms: a31.passengerRow.hotelRoomsEst,
  laterSeats: a31.passengerRow.seatsOnLaterFlights,
  openSeatsDen: a31.laterDen.openSeats,
  notCovered: a31.passengerRow.paxNotCovered,
  crewId: a31.scheduleRow.crew,
  rateMin: Math.min(...workbook.hotels.map((h) => Number(h["Disruption Rate $"]))),
  rateMax: Math.max(...workbook.hotels.map((h) => Number(h["Disruption Rate $"]))),
  roomsAvailable: workbook.hotels.reduce((sum, h) => sum + Number(h["Rooms Available"]), 0),
  roomShortfall: Math.abs(dashboardValue("Hotel room shortfall / surplus")),
  roomsRequired: dashboardValue("Estimated hotel rooms required"),
  networkNotCovered: dashboardValue("Passengers not covered by later capacity"),
  /** Source: workbook simulation date, used for maintenance deadlines. */
  operatingDay: 6,
  /** Source: keynote impact window. */
  impactStart: 11 * 60,
  impactEnd: 19 * 60,
  /** Source: keynote decision beat, Wednesday 12:20 CDT. */
  decisionClockMinutes: 12 * 60 + 20,
} as const;

export function clockAfter(minutes: number): string {
  const total = FACTS.decisionClockMinutes + Math.round(minutes);
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
