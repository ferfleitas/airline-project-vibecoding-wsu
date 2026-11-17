import agentSystemFile from "@/disruption_agent_system_v2.json";
import regulatoryFile from "@/regulatory_rules_v1.json";
import type { Authority } from "@/lib/contract";
import { SEAT_IDS } from "@/lib/seat-ids";
import { dutyLabel, type DeskSeed } from "@/lib/seed-types";

export type OptionId = "hold-mci" | "divert-stl" | "return-den";

export type RegulatoryState =
  | "COMPLIANT"
  | "AT_RISK"
  | "NONCOMPLIANT"
  | "UNKNOWN"
  | "HUMAN_REVIEW_REQUIRED";

export type RuleFinding = {
  ruleId: string;
  area: string;
  source: string;
  state: RegulatoryState;
  note: string;
  missingInputs: string[];
};

export type OptionRegulation = {
  optionId: OptionId;
  state: RegulatoryState;
  ranked: boolean;
  ruleIds: string[];
  missingInputs: string[];
  findings: RuleFinding[];
  estCost: null;
};

export type SeatId = "weather-atc" | "dispatch" | "crew" | "passenger" | "maintenance";

export type SeatContract = {
  authority: Authority;
  ruleIds: string[];
};

type RuleRecord = {
  id: string;
  area: string;
  source: string;
  type: string;
  ownerAgent: string;
  checks: string[];
  implementationNotes: string[];
  parameterStatuses: string[];
};

type Catalog = {
  rulesVersion: string;
  systemVersion: string;
  rules: Map<string, RuleRecord>;
  seats: Record<SeatId, SeatContract>;
  tableBSpotCheck: string;
  federalRestHours: number;
  sleepOpportunityCheck: string;
  fuelIsNotProofNote: string;
  fuelUnknownNote: string;
};

const STATE_ORDER: RegulatoryState[] = [
  "NONCOMPLIANT",
  "UNKNOWN",
  "HUMAN_REVIEW_REQUIRED",
  "AT_RISK",
  "COMPLIANT",
];

const RANKED_STATES = new Set<RegulatoryState>(["COMPLIANT", "AT_RISK"]);

const catalog = buildCatalog();

export function rulesVersion(): string {
  return catalog.rulesVersion;
}

export function systemVersion(): string {
  return catalog.systemVersion;
}

export function seatContract(seat: SeatId): SeatContract {
  return catalog.seats[seat];
}

export type RuleSummary = {
  id: string;
  area: string;
  source: string;
  type: string;
  ownerAgent: string;
  checks: string[];
  seats: SeatId[];
};

export function listRules(): RuleSummary[] {
  return [...catalog.rules.values()].map((rule) => ({
    id: rule.id,
    area: rule.area,
    source: rule.source,
    type: rule.type,
    ownerAgent: rule.ownerAgent,
    checks: [...rule.checks],
    seats: SEAT_IDS.filter((seat) => catalog.seats[seat].ruleIds.includes(rule.id)),
  }));
}

export function evaluateOption(seed: DeskSeed, optionId: OptionId): OptionRegulation {
  const findings = findingsFor(seed, optionId);
  const state = aggregate(findings);
  const missingInputs = unique(findings.flatMap((finding) => finding.missingInputs));
  return {
    optionId,
    state,
    ranked: RANKED_STATES.has(state),
    ruleIds: findings.map((finding) => finding.ruleId),
    missingInputs,
    findings,
    estCost: null,
  };
}

export function soleRankedOption(regulations: OptionRegulation[]): OptionId | null {
  const ranked = regulations.filter((item) => item.ranked);
  if (ranked.length !== 1) return null;
  return ranked[0].optionId;
}

function findingsFor(seed: DeskSeed, optionId: OptionId): RuleFinding[] {
  const shared = [
    fuelFinding(seed),
    pilotDutyFinding(seed),
    attendantDutyFinding(seed),
    extensionFinding(),
    diversionAuthorityFinding(),
    melFinding(seed),
    lightningHailFinding(),
    groundStopFinding(seed),
  ];
  if (optionId === "hold-mci") {
    return [...shared, rampLightningFinding()];
  }
  if (optionId === "divert-stl") {
    return [...shared, airportCapabilityFinding("STL"), stlHotelFinding(seed), wheelchairFinding(seed, "STL"), unaccompaniedMinorFinding(seed)];
  }
  return [...shared, wheelchairFinding(seed, "DEN")];
}

function fuelFinding(seed: DeskSeed): RuleFinding {
  const rule = ruleById("R05");
  const minutes = seed.a31.keynoteCard.fuelFlexibilityMinutes;
  const percent = seed.a31.aircraftRow.fuelPercent;
  return makeFinding(
    rule,
    "UNKNOWN",
    `Keynote flexibility is about ${minutes} minutes and the workbook fuel is ${percent}%. ${catalog.fuelIsNotProofNote} ${catalog.fuelUnknownNote}`,
    [
      "Actual fuel quantity, predicted burn, and alternate fuel. The keynote flexibility is not legal holding time.",
    ],
  );
}

function pilotDutyFinding(seed: DeskSeed): RuleFinding {
  const rule = ruleById("R01");
  const card = seed.a31.keynoteCard;
  const crew = seed.a31.crewRow;
  if (!catalog.tableBSpotCheck.includes("117.13")) {
    throw new Error("14 CFR 117.13 Table B is no longer on the spot-check list");
  }
  const missing = [
    `One duty clock. The keynote says ${card.dutyRemaining}, crew ${crew.id} pilots say ${dutyLabel(crew.pilotDutyHours)}, and flight attendants say ${dutyLabel(crew.faDutyHours)}.`,
    "14 CFR 117.13 Table B loaded from eCFR. This desk does not hardcode the table.",
  ];
  if (crew.minimumRestHours !== catalog.federalRestHours) {
    missing.push(
      `Workbook minimum rest is ${crew.minimumRestHours} hours. The federal check is ${catalog.sleepOpportunityCheck}.`,
    );
  } else {
    missing.push(`${catalog.sleepOpportunityCheck} is not in the seed.`);
  }
  return makeFinding(
    rule,
    "UNKNOWN",
    "A weather delay does not reset the FDP clock. The duty clocks disagree, Table B is not loaded, and the workbook rest figure is not treated as compliant.",
    missing,
  );
}

function attendantDutyFinding(seed: DeskSeed): RuleFinding {
  const rule = ruleById("R04");
  const crew = seed.a31.crewRow;
  return makeFinding(
    rule,
    "UNKNOWN",
    `Flight attendants on ${crew.id} are tracked apart from the pilots and have ${dutyLabel(crew.faDutyHours)} remaining in the workbook. Both crews have to be legal. These clocks do not support a compliant release.`,
    [
      `One flight-attendant duty clock for ${crew.id}. The workbook figure and the keynote duty remaining are not the same statement.`,
    ],
  );
}

function extensionFinding(): RuleFinding {
  const rule = ruleById("R02");
  return makeFinding(
    rule,
    "HUMAN_REVIEW_REQUIRED",
    "No option is planned around an FDP extension. An extension would need the pilot in command and the carrier.",
    [],
  );
}

function diversionAuthorityFinding(): RuleFinding {
  const rule = ruleById("R06");
  return makeFinding(
    rule,
    "HUMAN_REVIEW_REQUIRED",
    "Hold, continue, or divert stays with the pilot in command and the dispatcher. The engine ranks feasible options and does not make this call.",
    [],
  );
}

function melFinding(seed: DeskSeed): RuleFinding {
  const rule = ruleById("R15");
  const tail = seed.a31.aircraftRow;
  return makeFinding(
    rule,
    "UNKNOWN",
    `${tail.id} is ${tail.maintenanceStatus} until ${tail.maintenanceDeadline}, so the deadline does not block the tail. The seed has no MEL deferral record, so the deferral check is not compliant.`,
    [`MEL deferral record for ${tail.id}.`],
  );
}

function lightningHailFinding(): RuleFinding {
  const rule = ruleById("R16");
  return makeFinding(
    rule,
    "COMPLIANT",
    "No lightning-strike or hail report for this tail is in the seed. The maintenance flag is not raised. This does not declare the aircraft airworthy.",
    [],
  );
}

function groundStopFinding(seed: DeskSeed): RuleFinding {
  const rule = ruleById("R07");
  const card = seed.a31.keynoteCard;
  return makeFinding(
    rule,
    "COMPLIANT",
    `The keynote snapshot says the MCI ground stop is in effect (${card.status}). It removes departures toward MCI. It is not an instruction that tells this airborne flight which airport to use. Reopening is not in the snapshot.`,
    [],
  );
}

function rampLightningFinding(): RuleFinding {
  const rule = ruleById("R08");
  const illustrative = rule.parameterStatuses.some((status) => status.includes("illustrative") || status.includes("not_MCI"));
  if (!illustrative) {
    throw new Error("R08 ramp distances are no longer marked illustrative. The desk will not treat them as MCI policy.");
  }
  return makeFinding(
    rule,
    "UNKNOWN",
    "The ramp lightning distances in the rules file are an illustrative example, not MCI policy. They do not block an option.",
    ["MCI lightning ramp distances and reopening protocol."],
  );
}

function airportCapabilityFinding(station: string): RuleFinding {
  const rule = ruleById("R09");
  return makeFinding(
    rule,
    "UNKNOWN",
    `${station} being a named alternate does not prove the airport can accept this operation. Rescue and emergency capability are not in the files.`,
    [`Airport capability at ${station}, including rescue and emergency capability.`],
  );
}

function stlHotelFinding(seed: DeskSeed): RuleFinding {
  const rule = ruleById("R12");
  if (seed.station.stlHotelRows.length > 0) {
    return makeFinding(
      rule,
      "COMPLIANT",
      "An STL hotel row is in the workbook. Weather-disruption care is still carrier policy, not a federal hotel mandate.",
      [],
    );
  }
  return makeFinding(
    rule,
    "UNKNOWN",
    "The workbook has no STL hotel row. For a weather disruption that is a carrier-policy gap, not a federal noncompliance.",
    ["STL hotel row. This is carrier policy for a weather disruption, not a federal block."],
  );
}

function wheelchairFinding(seed: DeskSeed, station: string): RuleFinding {
  const rule = ruleById("R13");
  const card = seed.a31.keynoteCard;
  const row = seed.a31.passengerRow;
  return makeFinding(
    rule,
    "UNKNOWN",
    `The keynote lists ${card.wheelchairs} wheelchair passengers and ${row.flightId} lists ${row.wheelchair}. Assistance at ${station} is not in the files. Assisted passengers are not traded away to protect the network.`,
    [
      `Which wheelchair count is aboard, ${card.wheelchairs} or ${row.wheelchair}.`,
      `Wheelchair assistance at ${station}.`,
    ],
  );
}

function unaccompaniedMinorFinding(seed: DeskSeed): RuleFinding {
  const rule = ruleById("R14");
  const count = seed.a31.passengerRow.unaccompaniedMinors;
  if (count > 0) {
    return makeFinding(
      rule,
      "HUMAN_REVIEW_REQUIRED",
      `${seed.a31.passengerRow.flightId} lists ${count} unaccompanied minors. That opens a human safeguarding workflow.`,
      [`Unaccompanied-minor diversion procedure for ${count} minors.`],
    );
  }
  return makeFinding(
    rule,
    "COMPLIANT",
    `${seed.a31.passengerRow.flightId} lists ${count} unaccompanied minors. The safeguarding workflow is not opened for this flight.`,
    [],
  );
}

function makeFinding(rule: RuleRecord, state: RegulatoryState, note: string, missingInputs: string[]): RuleFinding {
  return {
    ruleId: rule.id,
    area: rule.area,
    source: rule.source,
    state,
    note,
    missingInputs,
  };
}

function aggregate(findings: RuleFinding[]): RegulatoryState {
  for (const state of STATE_ORDER) {
    if (findings.some((finding) => finding.state === state)) return state;
  }
  return "UNKNOWN";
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

function ruleById(id: string): RuleRecord {
  const rule = catalog.rules.get(id);
  if (!rule) throw new Error(`Regulatory rule ${id} is not in regulatory_rules_v1.json`);
  return rule;
}

function buildCatalog(): Catalog {
  const rulesRoot = objectAt(regulatoryFile, "regulatory_rules");
  const systemRoot = objectAt(agentSystemFile, "disruption_agent_system");
  const rulesVersionValue = requiredString(rulesRoot, "version");
  const systemVersionValue = requiredString(systemRoot, "version");
  assertHandling(objectAt(rulesRoot, "handling_by_orchestrator"));
  const rules = indexRules(arrayAt(rulesRoot, "rules"));
  for (const id of ["R01", "R02", "R03", "R04", "R05", "R06", "R07", "R08", "R09", "R10", "R11", "R12", "R13", "R14", "R15", "R16"]) {
    if (!rules.has(id)) throw new Error(`Regulatory rule ${id} is missing`);
  }
  const spotCheck = stringArray(rulesRoot, "spot_check_first");
  const tableBSpotCheck = spotCheck.find((item) => item.includes("117.13"));
  if (!tableBSpotCheck) {
    throw new Error("regulatory_rules_v1.json does not flag 14 CFR 117.13 Table B for a spot check");
  }
  const restCheck = rules.get("R01")?.checks.find((item) => item.includes("consecutive hours"));
  const restMatch = restCheck?.match(/(\d+)\s+consecutive hours/);
  if (!restCheck || !restMatch) throw new Error("R01 does not state a consecutive-hours rest check");
  const fuelNotes = rules.get("R05")?.implementationNotes ?? [];
  const fuelIsNotProofNote = fuelNotes.find((item) => item.includes("NOT proof"));
  const fuelUnknownNote = fuelNotes.find((item) => item.includes("UNKNOWN"));
  if (!fuelIsNotProofNote || !fuelUnknownNote) {
    throw new Error("R05 no longer states that a flexibility figure is not legal fuel");
  }
  return {
    rulesVersion: rulesVersionValue,
    systemVersion: systemVersionValue,
    rules,
    seats: readSeats(systemRoot),
    tableBSpotCheck,
    federalRestHours: Number(restMatch[1]),
    sleepOpportunityCheck: restCheck,
    fuelIsNotProofNote,
    fuelUnknownNote,
  };
}

function readSeats(systemRoot: Record<string, unknown>): Record<SeatId, SeatContract> {
  const agents = arrayAt(systemRoot, "agents");
  const weather = agentById(agents, "weather_atc_feed");
  const crew = agentById(agents, "crew_scheduling_agent");
  const maintenance = agentById(agents, "maintenance_agent");
  const customer = agentById(agents, "customer_service_agent");
  const safety = agentById(agents, "safety_agent");
  const operations = agentById(agents, "sw_operations_agent");
  const dispatch = subagentById(arrayAt(operations, "subagents"), "dispatch_occ_subagent");
  const divertAction = actionByName(arrayAt(dispatch, "actions"), "recommend_hold_continue_divert");
  if (requiredString(divertAction, "autonomy") !== "human_decides") {
    throw new Error("Dispatch diversion is no longer human_decides in the agent system file");
  }
  assertRuleList(weather, ["R07"]);
  assertRuleList(crew, ["R01", "R02", "R03", "R04"]);
  assertRuleList(maintenance, ["R15", "R16"]);
  assertRuleList(customer, ["R10", "R11", "R12", "R13", "R14"]);
  assertRuleList(safety, ["R08", "R09", "R16"]);
  assertRuleList(dispatch, ["R05", "R06", "R07"]);
  return {
    "weather-atc": { authority: authorityFrom(weather, "event_producer"), ruleIds: ["R07"] },
    dispatch: { authority: authorityFrom(operations, "soft_recommend"), ruleIds: ["R05", "R06", "R07"] },
    crew: { authority: authorityFrom(crew, "hard_block"), ruleIds: ["R01", "R02", "R03", "R04"] },
    passenger: { authority: authorityFrom(customer, "soft_recommend"), ruleIds: ["R10", "R12", "R13", "R14"] },
    maintenance: { authority: authorityFrom(maintenance, "hard_block"), ruleIds: ["R15", "R16"] },
  };
}

function authorityFrom(record: Record<string, unknown>, expected: string): Authority {
  const authority = requiredString(record, "authority");
  if (authority !== expected) {
    throw new Error(`Expected authority ${expected} and the agent system file says ${authority}`);
  }
  if (authority === "event_producer" || authority === "hard_block" || authority === "soft_recommend") {
    return authority;
  }
  throw new Error(`Authority ${authority} is not a seat authority`);
}

function assertRuleList(record: Record<string, unknown>, expected: string[]) {
  const actual = stringArray(record, "regulatory_rules");
  for (const id of expected) {
    if (!actual.includes(id)) throw new Error(`${requiredString(record, "id")} is missing rule ${id}`);
  }
}

function assertHandling(handling: Record<string, unknown>) {
  const compliant = requiredString(handling, "COMPLIANT").toLowerCase();
  const atRisk = requiredString(handling, "AT_RISK").toLowerCase();
  const unknown = requiredString(handling, "UNKNOWN").toLowerCase();
  const blocked = requiredString(handling, "NONCOMPLIANT").toLowerCase();
  if (!compliant.includes("eligible")) throw new Error("COMPLIANT is no longer eligible for ranking");
  if (!atRisk.includes("keep")) throw new Error("AT_RISK is no longer kept in the ranking");
  if (!unknown.includes("ranking")) throw new Error("UNKNOWN handling no longer speaks to ranking");
  if (!blocked.includes("remove")) throw new Error("NONCOMPLIANT is no longer removed");
}

function indexRules(rules: unknown[]): Map<string, RuleRecord> {
  const indexed = new Map<string, RuleRecord>();
  for (const entry of rules) {
    const record = asRecord(entry, "rule");
    const id = requiredString(record, "id");
    indexed.set(id, {
      id,
      area: requiredString(record, "area"),
      source: requiredString(record, "source"),
      type: requiredString(record, "type"),
      ownerAgent: requiredString(record, "owner_agent"),
      checks: optionalStringArray(record, "checks"),
      implementationNotes: optionalStringArray(record, "implementation_notes"),
      parameterStatuses: parameterStatuses(record),
    });
  }
  return indexed;
}

function parameterStatuses(record: Record<string, unknown>): string[] {
  const parameters = record.parameters;
  if (parameters === undefined) return [];
  const bag = asRecord(parameters, "parameters");
  const statuses: string[] = [];
  for (const value of Object.values(bag)) {
    const parameter = asRecord(value, "parameter");
    statuses.push(requiredString(parameter, "status"));
  }
  return statuses;
}

function agentById(agents: unknown[], id: string): Record<string, unknown> {
  for (const entry of agents) {
    const record = asRecord(entry, "agent");
    if (record.id === id) return record;
  }
  throw new Error(`Agent ${id} is not in disruption_agent_system_v2.json`);
}

function subagentById(subagents: unknown[], id: string): Record<string, unknown> {
  for (const entry of subagents) {
    const record = asRecord(entry, "subagent");
    if (record.id === id) return record;
  }
  throw new Error(`Subagent ${id} is not in disruption_agent_system_v2.json`);
}

function actionByName(actions: unknown[], name: string): Record<string, unknown> {
  for (const entry of actions) {
    const record = asRecord(entry, "action");
    if (record.name === name) return record;
  }
  throw new Error(`Action ${name} is not in disruption_agent_system_v2.json`);
}

function objectAt(file: unknown, key: string): Record<string, unknown> {
  const root = asRecord(file, "json root");
  return asRecord(root[key], key);
}

function arrayAt(record: Record<string, unknown>, key: string): unknown[] {
  const value = record[key];
  if (!Array.isArray(value)) throw new Error(`${key} must be a list`);
  return value;
}

function stringArray(record: Record<string, unknown>, key: string): string[] {
  return arrayAt(record, key).map((item, index) => {
    if (typeof item !== "string") throw new Error(`${key}[${index}] must be a string`);
    return item;
  });
}

function optionalStringArray(record: Record<string, unknown>, key: string): string[] {
  if (record[key] === undefined) return [];
  return stringArray(record, key);
}

function requiredString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Missing ${key}`);
  }
  return value;
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${label} must be an object`);
  }
  const record: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    record[key] = entry;
  }
  return record;
}
