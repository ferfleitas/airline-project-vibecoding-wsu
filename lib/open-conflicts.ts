import { dashboardValue, type Conflict, type DeskSeed } from "@/lib/seed-types";

export type ConflictReading = {
  source: string;
  value: string;
};

export type OpenConflict = {
  id: string;
  title: string;
  scope: string;
  summary: string;
  detail: string;
  kind: "station" | "source";
  readings: ConflictReading[];
  note?: string;
};

export function openConflicts(seed: DeskSeed): OpenConflict[] {
  const hotelsAvailable = dashboardValue(seed, "Hotel rooms currently available");
  const hotelsRequired = dashboardValue(seed, "Estimated hotel rooms required");
  const shortfall = dashboardValue(seed, "Hotel room shortfall / surplus");
  const highRisk = dashboardValue(seed, "High-risk crews");
  const criticalCount = dashboardValue(seed, "Aircraft maintenance critical");
  const booked = dashboardValue(seed, "Total booked passengers");

  const station: OpenConflict[] = [
    {
      id: "ground-stop",
      title: "Ground stop",
      scope: "MCI",
      summary: "No Southwest aircraft may depart toward MCI.",
      detail: `No Southwest aircraft may depart toward MCI. ${seed.keynote.card.impactWindow} is the impact window on the earlier beats. Airborne flights must hold, continue, or divert.`,
      kind: "station",
      readings: [],
    },
    {
      id: "hotels",
      title: "Hotel rooms",
      scope: "Station",
      summary: `${hotelsAvailable.toLocaleString("en-US")} available against ${hotelsRequired.toLocaleString("en-US")} required. Shortfall ${Math.abs(shortfall).toLocaleString("en-US")}.`,
      detail: `${hotelsAvailable.toLocaleString("en-US")} rooms available against ${hotelsRequired.toLocaleString("en-US")} required. Shortfall ${Math.abs(shortfall).toLocaleString("en-US")}. The sheet has no STL hotel.`,
      kind: "station",
      readings: [],
    },
    {
      id: "crews",
      title: "Crew legality",
      scope: "Station",
      summary: `${highRisk} high-risk crews. One of them is C31, based at MCI.`,
      detail: `${highRisk} crews are high-risk on the dashboard. One of them is C31, based at MCI.`,
      kind: "station",
      readings: [],
    },
    {
      id: "maintenance",
      title: "Maintenance-critical aircraft",
      scope: "Station",
      summary: `${criticalCount} maintenance-critical aircraft. Several deadlines fall on October 6.`,
      detail: `${criticalCount} aircraft are maintenance-critical. Several deadlines fall on October 6. The bank has ${booked.toLocaleString("en-US")} booked passengers.`,
      kind: "station",
      readings: [],
    },
  ];

  const sources: OpenConflict[] = seed.a31.conflicts.map((conflict) => ({
    id: conflict.id,
    title: conflict.topic,
    scope: "Sources disagree",
    summary: sourceSummary(conflict),
    detail: conflict.readings.map((reading) => `${reading.source}: ${reading.value}`).join(" "),
    kind: "source",
    readings: conflict.readings.map((reading) => ({ source: reading.source, value: reading.value })),
    note: conflict.note,
  }));

  return [...station, ...sources];
}

function sourceSummary(conflict: Conflict): string {
  const parts = conflict.readings.map((reading) => `${labelSource(reading.source)}: ${clip(reading.value)}`);
  const body = parts.join(" · ");
  const withNote = conflict.note ? `${body}. ${conflict.note}` : body;
  if (withNote.length <= 170) return withNote;
  const extra = parts.length - 1;
  const tail = conflict.note ? ` ${conflict.note}` : "";
  return `${parts[0]}. ${extra} other source${extra === 1 ? "" : "s"} disagree.${tail}`;
}

function labelSource(source: string): string {
  if (source.startsWith("Keynote")) return "Keynote";
  if (source.startsWith("Schedule")) return "Schedule";
  if (source.toLowerCase().includes("aircraft")) return "Aircraft sheet";
  if (source.toLowerCase().includes("crew")) return "Crew sheet";
  if (source.toLowerCase().includes("passenger")) return "Passenger sheet";
  return source.split(",")[0] ?? source;
}

function clip(value: string, max = 80): string {
  const clean = value.replace(/\s+/g, " ").trim().replace(/\.$/, "");
  const first = clean.split(". ")[0] ?? clean;
  const chosen = first.trim().length >= 12 ? first.trim() : clean;
  if (chosen.length <= max) return chosen;
  return `${chosen.slice(0, max - 1).trim()}…`;
}
