import { denReturnVisible } from "@/data/assumptions/alternates";
import type { AgentReport, Authority } from "@/lib/contract";
import {
  evaluateOption,
  rulesVersion,
  soleRankedOption,
  systemVersion,
  type OptionId,
  type OptionRegulation,
} from "@/lib/regulatory-engine";
import { dashboardValue, type Conflict, type DeskSeed } from "@/lib/seed-types";

export type { OptionId };

export type OptionFlag = {
  agent: string;
  authority: Authority;
  note: string;
};

export type DeskOption = {
  id: OptionId;
  title: string;
  summary: string;
  recommended: boolean;
  visible: boolean;
  flags: OptionFlag[];
  creates: string[];
  doesNotSolve: string[];
  regulation: OptionRegulation;
};

export type Orchestration = {
  identity: { id: string; name: string; role: string };
  authority: "coordinates";
  mapLine: string;
  humanCounterpart: string;
  conflicts: Conflict[];
  known: string[];
  unknowns: string[];
  options: DeskOption[];
  maintenanceNote: string;
  rulesVersion: string;
  systemVersion: string;
  rankedOptionId: OptionId | null;
};

function byId(reports: AgentReport[], id: string): AgentReport {
  const report = reports.find((item) => item.identity.id === id);
  if (!report) {
    throw new Error(`Missing agent report ${id}`);
  }
  return report;
}

export function orchestrate(seed: DeskSeed, reports: AgentReport[], denReturnLegal: boolean): Orchestration {
  const card = seed.a31.keynoteCard;
  const tail = seed.a31.aircraftRow;
  const crewRow = seed.a31.crewRow;
  const later = seed.a31.laterDen;
  const hotelsAvailable = dashboardValue(seed, "Hotel rooms currently available");
  const hotelsRequired = dashboardValue(seed, "Estimated hotel rooms required");
  const shortfall = dashboardValue(seed, "Hotel room shortfall / surplus");
  const highRisk = dashboardValue(seed, "High-risk crews");
  const criticalCount = dashboardValue(seed, "Aircraft maintenance critical");
  const weather = byId(reports, "weather-atc");
  const dispatchReport = byId(reports, "dispatch");
  const crewReport = byId(reports, "crew");
  const passengerReport = byId(reports, "passenger");
  const maintenanceReport = byId(reports, "maintenance");
  const legs = tail.nextLegs.join("–");
  const unsolved = [
    `Hotel shortfall: ${hotelsAvailable} rooms available against ${hotelsRequired.toLocaleString("en-US")} required (shortfall ${Math.abs(shortfall).toLocaleString("en-US")}).`,
    `${highRisk} high-risk crews on the dashboard, including ${crewRow.id}.`,
    `${criticalCount} maintenance-critical aircraft, several of them due October 6.`,
  ];

  const holdRegulation = evaluateOption(seed, "hold-mci");
  const stlRegulation = evaluateOption(seed, "divert-stl");
  const denRegulation = evaluateOption(seed, "return-den");
  const rankedOptionId = soleRankedOption([holdRegulation, stlRegulation, denRegulation]);

  const hold: DeskOption = {
    id: "hold-mci",
    title: "Hold or continue to MCI",
    summary: "Visible. Not a ranked recovery. The ground stop constrains departures toward MCI and does not order this airborne flight to a field.",
    recommended: rankedOptionId === "hold-mci",
    visible: holdRegulation.state !== "NONCOMPLIANT",
    flags: [
      {
        agent: weather.identity.name,
        authority: weather.authority,
        note: "Publishes the ground stop. Reopening is unknown. Does not vote.",
      },
      {
        agent: dispatchReport.identity.name,
        authority: dispatchReport.authority,
        note: `About ${card.fuelFlexibilityMinutes} minutes of flexibility is not legal holding fuel. Latest safe decision time stays UNKNOWN.`,
      },
    ],
    creates: [
      "A31 stays aimed at a field the keynote says is in a ground stop. Reopening is unknown.",
      `The keynote fuel flexibility is about ${card.fuelFlexibilityMinutes} minutes. That figure is not a legal hold time.`,
      "If the stop does not lift, the divert choice gets worse, and the duty clocks still disagree.",
    ],
    doesNotSolve: [
      ...unsolved,
      "It does not resolve where A31 is, which load is aboard, or the fuel-unit conflict.",
    ],
    regulation: holdRegulation,
  };

  const stl: DeskOption = {
    id: "divert-stl",
    title: "Divert to STL",
    summary: "Visible. Not ranked. STL is on the Tier 1 row, and that network fact does not make the option legal.",
    recommended: rankedOptionId === "divert-stl",
    visible: stlRegulation.state !== "NONCOMPLIANT",
    flags: [
      {
        agent: passengerReport.identity.name,
        authority: passengerReport.authority,
        note: `Wheelchairs stay side by side: keynote ${card.wheelchairs}, ${seed.a31.passengerRow.flightId} ${seed.a31.passengerRow.wheelchair}. Assistance at STL is not in the files.`,
      },
      {
        agent: crewReport.identity.name,
        authority: crewReport.authority,
        note: `Does not block and does not clear. Clocks disagree. Workbook rest is ${crewRow.minimumRestHours} hours, which is not the federal rest check. No STL hotel row is a policy gap, not a duty exceedance.`,
      },
      {
        agent: dispatchReport.identity.name,
        authority: dispatchReport.authority,
        note: `The ${legs} rotation is network context. It does not rank STL while fuel is UNKNOWN.`,
      },
    ],
    creates: [
      `The workbook rotation ${legs} does not operate as planned. That is a network consequence, not a clearance.`,
      `Crew ${crewRow.id} is ${crewRow.legality} legality in the workbook, base ${crewRow.base}. There is no STL hotel row.`,
      `The keynote lists ${card.wheelchairs} wheelchair passengers. Station assistance at STL is not in the files.`,
      "The people on A31 leave the MCI–DEN departure. The desk does not pick 158 or 123.",
    ],
    doesNotSolve: [
      ...unsolved,
      `Later DEN seats (${later.openSeats} open, recovery ${later.recovery}) are MCI departures. They do not by themselves move people from STL.`,
    ],
    regulation: stlRegulation,
  };

  const denVisible = denReturnVisible(denReturnLegal) && denRegulation.state !== "NONCOMPLIANT";
  const den: DeskOption = {
    id: "return-den",
    title: "Return to DEN",
    summary: "Shown only after a human asserts the return is still legal. The assertion is not a fuel calculation, so the option stays unranked.",
    recommended: rankedOptionId === "return-den",
    visible: denVisible,
    flags: [
      {
        agent: crewReport.identity.name,
        authority: crewReport.authority,
        note: `Crew base is ${crewRow.base}. A DEN return strands ${crewRow.id} away from base. That is a note, not a federal block.`,
      },
      {
        agent: dispatchReport.identity.name,
        authority: dispatchReport.authority,
        note: "Saying the return is still legal shows this option. It does not supply fuel quantity, burn, or the alternate.",
      },
    ],
    creates: [
      `Crew base is ${crewRow.base}. A DEN return strands ${crewRow.id} off base. Workbook rest is still ${crewRow.minimumRestHours} hours. Legality in the workbook is still ${crewRow.legality}.`,
      `Passengers are back in Denver. Later MCI–DEN seats (${later.openSeats} open, recovery ${later.recovery}) do not help them.`,
      `The MCI departure and the downstream ${seed.a31.scheduleRow.nextCode} leg do not operate from MCI.`,
    ],
    doesNotSolve: [
      ...unsolved,
      `Maintenance on A31 was not the reason to avoid MCI. A31 is ${tail.maintenanceStatus.toLowerCase()} until ${tail.maintenanceDeadline}.`,
    ],
    regulation: denRegulation,
  };

  const options = [hold, stl, den];
  const agentUnknowns = reports.flatMap((report) => report.unknowns.map((item) => `${report.identity.name}: ${item}`));
  const regulatoryUnknowns = unique(options.flatMap((option) => option.regulation.missingInputs.map((item) => `Regulatory engine: ${item}`)));

  return {
    identity: { id: "orchestrator", name: "Orchestrator", role: "Coordinates, no veto" },
    authority: "coordinates",
    mapLine:
      "Routes every option through the regulatory engine. Ranks only COMPLIANT or AT_RISK. On this snapshot none qualify, so it does not recommend a field.",
    humanCounterpart: "Pilot in command and dispatcher. The COO sees the queue.",
    conflicts: seed.a31.conflicts,
    known: [
      "Wednesday 12:20 is a ground stop. No Southwest aircraft may depart toward MCI.",
      "Airborne aircraft must hold, continue, or divert. That call stays with the pilot in command and the dispatcher.",
      "STL is the only nearby alternate that the tiers file also marks Tier 1. That fact does not rank the option.",
      `A31 maintenance is ${tail.maintenanceStatus} until ${tail.maintenanceDeadline}. The deadline does not block this tail.`,
      `${criticalCount} other aircraft are maintenance-critical on the dashboard.`,
      `${hotelsAvailable} hotel rooms are available against ${hotelsRequired.toLocaleString("en-US")} required.`,
      `${highRisk} crews are high-risk, including ${crewRow.id}. ${crewRow.id} is based at ${crewRow.base}, workbook legality ${crewRow.legality}, workbook rest ${crewRow.minimumRestHours} hours.`,
      `Later MCI–DEN seats: ${later.openSeats} open, recovery ${later.recovery}.`,
      rankedOptionId
        ? `One option is eligible to rank: ${rankedOptionId}.`
        : "No option is COMPLIANT or AT_RISK. None is ranked. Cost is not attached.",
    ],
    unknowns: [
      ...agentUnknowns,
      ...regulatoryUnknowns,
      "Orchestrator: whether a return to DEN is still legal. That is a human assertion, not a figure in the files, and it does not make the return compliant.",
    ],
    options,
    maintenanceNote: maintenanceReport.recommendation,
    rulesVersion: rulesVersion(),
    systemVersion: systemVersion(),
    rankedOptionId,
  };
}

function unique(items: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    if (seen.has(item)) continue;
    seen.add(item);
    result.push(item);
  }
  return result;
}
