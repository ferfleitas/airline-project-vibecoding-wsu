/**
 * The question each department answers, and the few figures that answer it. Every
 * figure comes from the scenario; where there is no data the value says so.
 */
import { FACTS, count, dashboardValue, money } from "../engine/context";
import { flightBoard, heldDepartures, pendingDepartures } from "../engine/flights";
import { DEPARTMENTS } from "../engine/catalog";
import tiers from "../../data/seed/tiers.json";
import workbook from "../../data/seed/workbook.json";
import type { DepartmentId } from "../engine/types";
import type { Model } from "./model";

export interface Figure {
  label: string;
  value: string;
  note?: string;
}

export interface Mission {
  question: string;
  figures: Figure[];
  /** Extra sentence under the queue, for departments that publish and never decide. */
  note?: string;
}

export const QUESTION: Record<DepartmentId, string> = {
  coo: "What is the best overall decision?",
  operations: "What do we do next?",
  crew: "Can this crew legally continue?",
  maintenance: "Which aircraft cannot fly again?",
  safety: "What is unsafe or blocked?",
  legal: "Where is the exposure?",
  customer: "Who needs help?",
  finance: "What will this cost?",
  weather: "What could happen?",
  logistics: "Where can we operate and house people?",
  network: "How do we protect tomorrow?",
  comms: "Who must be told?",
};

const UNKNOWN = "Unknown";

const figure = (label: string, value: number | string, note?: string): Figure => ({ label, value: typeof value === "number" ? count(value) : value, note });

export function missionFor(departmentId: DepartmentId, model: Model): Mission {
  const question = QUESTION[departmentId];
  const blocked = model.aircraft.filter((a) => a.blocked);
  const held = heldDepartures();
  const reading = (topic: string) => model.scenario.conflicts.find((c) => c.topic === topic)?.readings ?? [];
  const uncovered = figure("Passengers without later capacity", FACTS.networkNotCovered);
  const rooms = figure("Hotel rooms available", FACTS.roomsAvailable, `${count(FACTS.roomsRequired)} needed`);

  const figures: Record<DepartmentId, () => Figure[]> = {
    coo: () => [],
    operations: () => [
      figure("Departures held", held.length, `${held.filter((f) => f.priority === "P1" || f.priority === "P2").length} top or high priority`),
      figure("Flights in the air", flightBoard(new Set()).filter((f) => f.status === "airborne").length, "Plus A31, which needs a decision"),
    ],
    crew: () => [
      figure(`Crew ${FACTS.crewId} legality risk`, "HIGH", reading("Duty").map((r) => `${r.source}: ${r.value}`).join(" ")),
      figure("High-risk crews", dashboardValue("High-risk crews")),
      figure("Reserves available or on call", dashboardValue("Available/on-call reserve resources")),
    ],
    maintenance: () => [
      figure("Blocked from next departure", blocked.length, blocked.map((a) => a.aircraftId).join(", ") || "None"),
      figure("On watch", model.aircraft.filter((a) => !a.blocked && !a.cleared).length),
    ],
    safety: () => [
      uncovered,
      figure("Options blocked right now", model.decisions.filter((d) => d.pending).flatMap((d) => d.options).filter((o) => o.effectiveBlocked).length),
      figure("Terminal capacity", UNKNOWN),
    ],
    legal: () => [
      uncovered,
      figure("Unconfirmed legal checks", model.decisions.filter((d) => d.pending).flatMap((d) => d.options).flatMap((o) => o.checks).filter((c) => c.agentId === "legal_agent" && c.verdict === "unknown").length, "Regulatory tables are not loaded"),
    ],
    customer: () => [
      figure("Passengers on A31", FACTS.passengers, `${FACTS.connections} connecting, ${FACTS.wheelchairs} wheelchair`),
      uncovered,
      figure("Unaccompanied minors", dashboardValue("Unaccompanied minors")),
      rooms,
    ],
    finance: () => [
      figure("Hotel exposure", `${money(FACTS.roomShortfall * FACTS.rateMin)}–${money(FACTS.roomShortfall * FACTS.rateMax)}`, `Alert threshold ${money(model.settings.params.spendAlertThreshold)}`),
      figure("Hotel room shortfall", FACTS.roomShortfall),
      figure("Total incident cost", "Not estimated", "Only hotel rates are in the sources"),
    ],
    weather: () => [
      figure("Reopening scenarios", "2 h · 12–24 h · 24–36 h", "Reopening time is unknown"),
      figure("Impact window", "11:00–19:00"),
    ],
    logistics: () => {
      const near = workbook.hotels.filter((h) => Number(h["Miles from MCI"]) <= model.settings.params.maxHotelMiles);
      return [
        figure(`Rooms within ${model.settings.params.maxHotelMiles} miles`, near.reduce((sum, h) => sum + Number(h["Rooms Available"]), 0), `At ${near.length} hotels`),
        rooms,
        figure("Gates and staff at alternates", UNKNOWN),
      ];
    },
    network: () => {
      const tier1 = tiers.tier1.map((t) => t.station);
      return [
        figure("Flights to Tier 1 stations", flightBoard(new Set()).filter((f) => tier1.includes(f.destination)).length, tier1.join(", ")),
        figure("Low-priority flights still on the ground", pendingDepartures().filter((f) => f.priority === "P4").length, "Consolidation candidates"),
        figure("Passengers without later capacity", FACTS.networkNotCovered),
      ];
    },
    comms: () => [
      figure("Draft awaiting approval", model.decisions.filter((d) => d.pending && d.id === "dec-comms-message").length),
      figure("Next update promised after", `${model.settings.params.messageUpdateMinutes} min`),
      figure("Booked passengers", dashboardValue("Total booked passengers")),
    ],
  };

  const publishesOnly = !model.decisions.some((d) => d.approver === departmentId) && DEPARTMENTS.some((d) => d.id === departmentId);
  return {
    question,
    figures: figures[departmentId](),
    note: publishesOnly ? "This department publishes information. It has no decisions of its own." : undefined,
  };
}
