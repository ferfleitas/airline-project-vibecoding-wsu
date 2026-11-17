import { readFileSync } from "node:fs";
import path from "node:path";
import type { A31Snapshot, DeskSeed, KeynoteBeat, KeynoteCard, ScheduleFlight, StationSlice, TierStation } from "@/lib/seed-types";

type ManifestFile = {
  seedVersion: string;
  conflictRule: string;
  keynoteCheck: string;
};

type KeynoteFile = {
  decisionBeatId: string;
  card: KeynoteCard;
  beats: KeynoteBeat[];
};

type TiersFile = {
  tier1CellText: string[];
  tier1: TierStation[];
  renameRule: string;
};

type WorkbookFile = {
  dashboard: StationSlice["dashboard"];
  extracts: Omit<StationSlice, "dashboard">;
};

function readJson<T>(name: string): T {
  const file = path.join(process.cwd(), "data", "seed", name);
  return JSON.parse(readFileSync(file, "utf8")) as T;
}

const REQUIRED_CONFLICTS = [
  "location",
  "load",
  "connections",
  "wheelchairs",
  "duty",
  "aircraft",
  "fuel",
  "priority",
];

const REQUIRED_DASHBOARD = [
  "Total booked passengers",
  "Hotel rooms currently available",
  "Estimated hotel rooms required",
  "Hotel room shortfall / surplus",
  "High-risk crews",
  "Aircraft maintenance critical",
  "Available/on-call reserve resources",
];

export type ScheduleFile = {
  dateLabel: string;
  operatingWindow: string;
  scheduledDepartures: number;
  priorityDefinitions: Record<string, string>;
  flights: ScheduleFlight[];
};

export function loadSchedule(): ScheduleFile {
  const file = readJson<ScheduleFile>("schedule.json");
  if (!Array.isArray(file.flights) || file.flights.length === 0) {
    throw new Error("Schedule has no flights");
  }
  return file;
}

export function loadSeed(): DeskSeed {
  const manifest = readJson<ManifestFile>("manifest.json");
  const keynote = readJson<KeynoteFile>("keynote.json");
  const a31 = readJson<A31Snapshot>("a31.json");
  const tiers = readJson<TiersFile>("tiers.json");
  const workbook = readJson<WorkbookFile>("workbook.json");

  const conflictIds = new Set(a31.conflicts.map((conflict) => conflict.id));
  for (const id of REQUIRED_CONFLICTS) {
    if (!conflictIds.has(id)) {
      throw new Error(`A31 conflict missing: ${id}`);
    }
  }
  if (a31.conflicts.length === 0) {
    throw new Error("A31 snapshot has no conflicting fields");
  }
  const labels = new Set(workbook.dashboard.map((row) => row.label));
  for (const label of REQUIRED_DASHBOARD) {
    if (!labels.has(label)) {
      throw new Error(`Dashboard row missing: ${label}`);
    }
  }
  if (!keynote.beats.some((beat) => beat.id === keynote.decisionBeatId && beat.phase === "decision")) {
    throw new Error("Keynote decision beat is missing");
  }

  return {
    manifest: {
      seedVersion: manifest.seedVersion,
      conflictRule: manifest.conflictRule,
      keynoteCheck: manifest.keynoteCheck,
    },
    keynote: {
      decisionBeatId: keynote.decisionBeatId,
      card: keynote.card,
      beats: keynote.beats,
    },
    a31,
    tiers: {
      tier1CellText: tiers.tier1CellText,
      tier1: tiers.tier1,
      renameRule: tiers.renameRule,
    },
    station: {
      dashboard: workbook.dashboard,
      ...workbook.extracts,
    },
  };
}
