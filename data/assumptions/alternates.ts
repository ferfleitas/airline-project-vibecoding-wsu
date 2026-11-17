/**
 * Reachable-field table for the A31 exercise.
 * Every minute in this file is an assumption. None of these times appear in
 * the schedule, the tiers sheet, the workbook, or the keynote.
 * The qualitative strength lines follow the keynote: nearby fields are not
 * equivalent, and DEN, DAL, MDW, and BWI are stronger places to keep an aircraft.
 */

export type Alternate = {
  code: string;
  name: string;
  group: "nearby" | "network";
  /** Rough airborne minutes from a late MCI arrival position. Assumption. */
  minutes: number;
  basis: "assumption";
  assumption: string;
  strength: string;
  offeredAsButton: boolean;
};

const ASSUMPTION =
  "Exercise assumption: rough airborne minutes from a late MCI arrival position. Not in the source files.";

export const alternates: Alternate[] = [
  {
    code: "STL",
    name: "St. Louis",
    group: "nearby",
    minutes: 50,
    basis: "assumption",
    assumption: ASSUMPTION,
    strength: "Nearby. The only nearby field on the Tier 1 row. Still not a DEN, DAL, MDW, or BWI station.",
    offeredAsButton: true,
  },
  {
    code: "OMA",
    name: "Omaha",
    group: "nearby",
    minutes: 32,
    basis: "assumption",
    assumption: ASSUMPTION,
    strength: "Nearby. Not listed on the tiers sheet.",
    offeredAsButton: false,
  },
  {
    code: "DSM",
    name: "Des Moines",
    group: "nearby",
    minutes: 40,
    basis: "assumption",
    assumption: ASSUMPTION,
    strength: "Nearby. Not listed on the tiers sheet.",
    offeredAsButton: false,
  },
  {
    code: "ICT",
    name: "Wichita",
    group: "nearby",
    minutes: 36,
    basis: "assumption",
    assumption: ASSUMPTION,
    strength: "Nearby. Not listed on the tiers sheet.",
    offeredAsButton: false,
  },
  {
    code: "TUL",
    name: "Tulsa",
    group: "nearby",
    minutes: 44,
    basis: "assumption",
    assumption: ASSUMPTION,
    strength: "Nearby. Not listed on the tiers sheet.",
    offeredAsButton: false,
  },
  {
    code: "DEN",
    name: "Denver",
    group: "network",
    minutes: 95,
    basis: "assumption",
    assumption: ASSUMPTION,
    strength: "Stronger Southwest station in the keynote: staffing, gates, maintenance, and connections. Outside 55 minutes unless a human asserts the return is still legal.",
    offeredAsButton: true,
  },
  {
    code: "DAL",
    name: "Dallas Love",
    group: "network",
    minutes: 80,
    basis: "assumption",
    assumption: ASSUMPTION,
    strength: "Stronger Southwest station in the keynote. Outside 55 minutes. This desk does not offer it as a button.",
    offeredAsButton: false,
  },
  {
    code: "MDW",
    name: "Chicago Midway",
    group: "network",
    minutes: 75,
    basis: "assumption",
    assumption: ASSUMPTION,
    strength: "Stronger Southwest station in the keynote. The tiers cell is spelled MDM and is read as MDW. Outside 55 minutes. This desk does not offer it as a button.",
    offeredAsButton: false,
  },
  {
    code: "BWI",
    name: "Baltimore",
    group: "network",
    minutes: 130,
    basis: "assumption",
    assumption: ASSUMPTION,
    strength: "Stronger Southwest station in the keynote. Outside 55 minutes. This desk does not offer it as a button.",
    offeredAsButton: false,
  },
];

export function fitsDefaultFuelWindow(alternate: Alternate, fuelMinutes: number): boolean {
  return alternate.group === "nearby" && alternate.minutes <= fuelMinutes;
}

/** DEN appears only after a human asserts the return is still legal. */
export function denReturnVisible(denReturnLegal: boolean): boolean {
  return denReturnLegal;
}
