/**
 * Parameters for the MCI ground-stop exercise.
 *
 * Values marked ASSUMPTION are not in the source files (schedule, workbook,
 * tiers sheet, keynote). They are exercise parameters and should be reviewed
 * before any real use. Values marked SOURCE come from the seed data.
 */
export const PARAMS = {
  /** SOURCE: keynote, "about 55 minutes of hold/diversion flexibility". */
  fuelFlexMinutes: 55,
  /** ASSUMPTION: time spent holding before a decision is executed. */
  holdWaitMinutes: 20,
  /** ASSUMPTION: ground time at the alternate before the crew can be repositioned. */
  groundMinutesAfterDiversion: 60,
  /**
   * SOURCE, conservative: the keynote gives 4:20 remaining duty for the crew,
   * the workbook gives FA duty 3.3 h for crew C31. The lower value is used.
   */
  crewDutyMinutes: 198,
  /** ASSUMPTION: fuel margin below this value is AT_RISK. */
  fuelRiskMarginMinutes: 10,
  /** ASSUMPTION: remaining crew duty below this value is AT_RISK. */
  crewRiskMarginMinutes: 60,
  /** Orchestrator rule from disruption_agent_system_v2.json: confidence < 0.7 on a human decision is escalated. */
  confidenceThreshold: 0.7,
  /** Decision clock from the keynote beat, Wednesday 12:20 (CDT). */
  decisionClockMinutes: 12 * 60 + 20,
  /** SOURCE: schedule row 31, departure 12:35; workbook F31 departs 13:15. */
  scheduleCrew: "C31",
} as const;

export interface AlternateField {
  code: string;
  name: string;
  /** ASSUMPTION: rough airborne minutes from a late MCI arrival position. */
  minutes: number;
  group: "nearby" | "network";
  /** SOURCE: keynote calls these "stronger stations". Maintenance and hotel data are not verified. */
  strongStation: boolean;
}

export const ALTERNATES: AlternateField[] = [
  { code: "OMA", name: "Omaha", minutes: 32, group: "nearby", strongStation: false },
  { code: "ICT", name: "Wichita", minutes: 36, group: "nearby", strongStation: false },
  { code: "DSM", name: "Des Moines", minutes: 40, group: "nearby", strongStation: false },
  { code: "TUL", name: "Tulsa", minutes: 44, group: "nearby", strongStation: false },
  { code: "STL", name: "St. Louis", minutes: 50, group: "nearby", strongStation: false },
  { code: "MDW", name: "Chicago Midway", minutes: 75, group: "network", strongStation: true },
  { code: "DAL", name: "Dallas Love", minutes: 80, group: "network", strongStation: true },
  { code: "DEN", name: "Denver", minutes: 95, group: "network", strongStation: true },
  { code: "BWI", name: "Baltimore", minutes: 130, group: "network", strongStation: true },
];

/** Keynote beats are the ops clock; a time label is derived from minutes after 12:20. */
export function clockAfter(minutes: number): string {
  const total = PARAMS.decisionClockMinutes + Math.round(minutes);
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
