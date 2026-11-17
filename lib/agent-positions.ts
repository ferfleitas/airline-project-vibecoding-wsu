import type { AgentReport, Authority } from "@/lib/contract";
import { isSeatId, SEAT_IDS } from "@/lib/agent-profile";
import type { DeskOption } from "@/lib/orchestrate";
import { seatContract, type OptionId, type RegulatoryState, type RuleFinding } from "@/lib/regulatory-engine";

export type RegulatoryNote = {
  ruleId: string;
  state: RegulatoryState;
  note: string;
  optionTitle: string | null;
};

export type SituationPosition = {
  id: string;
  name: string;
  authority: Authority;
  line: string;
  detail: string;
  aboutConflict: boolean;
  recommendation: string;
  notes: RegulatoryNote[];
};

const SEVERITY: RegulatoryState[] = ["NONCOMPLIANT", "UNKNOWN", "HUMAN_REVIEW_REQUIRED", "AT_RISK", "COMPLIANT"];

const CONSTRAINT = /does not (choose|vote|pick|clear|block|declare)|do not choose/i;

const PATTERNS: Record<string, readonly RegExp[]> = {
  "ground-stop": [/ground stop/i, /reopening/i, /airport closed/i],
  hotels: [/hotel/i],
  crews: [/duty/i, /clock/i, /rest/i, /legality/i, /extension/i, /base/i],
  maintenance: [/maintenance/i, /MEL/i, /airworthy/i, /deadline/i, /lightning/i, /hail/i],
  location: [/airborne/i, /current location/i, /files a/i],
  load: [/passenger/i, /booked/i],
  connections: [/connect/i],
  wheelchairs: [/wheelchair/i, /assistance/i],
  duty: [/duty/i, /clock/i, /rest/i, /extension/i, /FDP/i],
  aircraft: [/737/i, /MAX 8/i],
  fuel: [/fuel/i, /flexibility/i, /burn/i, /diversion time/i],
  priority: [/priority/i],
  "departure-clock": [/departing/i, /departure/i],
};

const CONFLICT_RULES: Record<string, readonly string[]> = {
  "ground-stop": ["R07"],
  hotels: ["R12"],
  crews: ["R01", "R02", "R04"],
  maintenance: ["R15", "R16"],
  wheelchairs: ["R13"],
  duty: ["R01", "R02", "R04"],
  fuel: ["R05"],
};

const LEAD: Record<string, string> = {
  "ground-stop": "weather-atc",
  hotels: "crew",
  crews: "crew",
  maintenance: "maintenance",
  location: "dispatch",
  load: "passenger",
  connections: "passenger",
  wheelchairs: "passenger",
  duty: "crew",
  aircraft: "dispatch",
  fuel: "dispatch",
  priority: "passenger",
  "departure-clock": "dispatch",
};

export function leadSeat(conflictId: string): string {
  return LEAD[conflictId] ?? SEAT_IDS[0];
}

export function situationPositions(conflictId: string, reports: AgentReport[], options: DeskOption[]): SituationPosition[] {
  const patterns = PATTERNS[conflictId] ?? [];
  const rules = CONFLICT_RULES[conflictId] ?? [];
  return reports.map((report) => positionFor(report, patterns, rules, options));
}

export function unrankedSentence(options: DeskOption[], rankedOptionId: OptionId | null): string {
  const ranked = rankedOptionId ? options.find((option) => option.id === rankedOptionId && option.regulation.ranked) : undefined;
  if (ranked) return `${ranked.title} is the only option eligible to rank.`;
  const visible = options.filter((option) => option.visible);
  const hidden = options.filter((option) => !option.visible);
  if (visible.length === 0) return "No option is on the board, and none is ranked.";
  const names = joinNames(visible.map((option) => option.title));
  const verb = visible.length === 1 ? "stays" : "stay";
  const states = unique(visible.map((option) => option.regulation.state));
  const hiddenNames = joinNames(hidden.map((option) => option.title));
  const hiddenVerb = hidden.length === 1 ? "is" : "are";
  if (states.length === 1) {
    const head = `${names} ${verb} ${states[0]}, and none is ranked`;
    return hidden.length === 0 ? `${head}.` : `${head}, while ${hiddenNames} ${hiddenVerb} not on the board.`;
  }
  const parts = visible.map((option) => `${option.title} stays ${option.regulation.state}`);
  const head = `${joinNames(parts)}, and none is ranked`;
  return hidden.length === 0 ? `${head}.` : `${head}, while ${hiddenNames} ${hiddenVerb} not on the board.`;
}

function positionFor(
  report: AgentReport,
  patterns: readonly RegExp[],
  rules: readonly string[],
  options: DeskOption[],
): SituationPosition {
  const notes = regulatoryNotes(report, rules, options);
  const topical = sentences(report.recommendation).filter((sentence) => patterns.some((pattern) => pattern.test(sentence)));
  const constraint = sentences(report.recommendation).filter((sentence) => CONSTRAINT.test(sentence));
  if (topical.length > 0) {
    return {
      id: report.identity.id,
      name: report.identity.name,
      authority: report.authority,
      line: topical[0],
      detail: joinUnique(inOrder(sentences(report.recommendation), [...topical, ...constraint])),
      aboutConflict: true,
      recommendation: report.recommendation,
      notes,
    };
  }
  const fromFinding = sentences(report.finding).filter((sentence) => patterns.some((pattern) => pattern.test(sentence))).slice(0, 2);
  if (fromFinding.length > 0) {
    return {
      id: report.identity.id,
      name: report.identity.name,
      authority: report.authority,
      line: fromFinding[0],
      detail: joinUnique([...fromFinding, ...constraint]),
      aboutConflict: true,
      recommendation: report.recommendation,
      notes,
    };
  }
  return {
    id: report.identity.id,
    name: report.identity.name,
    authority: report.authority,
    line: notes.length > 0 ? regulatoryLine(notes) : "No statement in this report is about this conflict.",
    detail: "",
    aboutConflict: false,
    recommendation: report.recommendation,
    notes,
  };
}

function regulatoryNotes(report: AgentReport, rules: readonly string[], options: DeskOption[]): RegulatoryNote[] {
  if (!isSeatId(report.identity.id) || rules.length === 0) return [];
  const owned = new Set(seatContract(report.identity.id).ruleIds.filter((id) => rules.includes(id)));
  if (owned.size === 0) return [];
  const pairs: { optionTitle: string; finding: RuleFinding }[] = [];
  for (const option of options) {
    if (!option.visible) continue;
    for (const finding of option.regulation.findings) {
      if (!owned.has(finding.ruleId)) continue;
      pairs.push({ optionTitle: option.title, finding });
    }
  }
  return collapseNotes(pairs);
}

function collapseNotes(pairs: { optionTitle: string; finding: RuleFinding }[]): RegulatoryNote[] {
  const groups = new Map<string, { finding: RuleFinding; options: string[] }>();
  for (const pair of pairs) {
    const key = `${pair.finding.ruleId}\u0000${pair.finding.state}\u0000${pair.finding.note}`;
    const existing = groups.get(key);
    if (existing) existing.options.push(pair.optionTitle);
    else groups.set(key, { finding: pair.finding, options: [pair.optionTitle] });
  }
  const grouped = [...groups.values()];
  const counts = new Map<string, number>();
  for (const group of grouped) {
    counts.set(group.finding.ruleId, (counts.get(group.finding.ruleId) ?? 0) + 1);
  }
  return grouped
    .map((group) => ({
      ruleId: group.finding.ruleId,
      state: group.finding.state,
      note: group.finding.note,
      optionTitle: (counts.get(group.finding.ruleId) ?? 0) > 1 ? group.options.join(", ") : null,
    }))
    .sort((a, b) => SEVERITY.indexOf(a.state) - SEVERITY.indexOf(b.state) || a.ruleId.localeCompare(b.ruleId));
}

function regulatoryLine(notes: RegulatoryNote[]): string {
  const seen = new Set<string>();
  const parts: string[] = [];
  for (const note of notes) {
    const key = `${note.ruleId}:${note.state}`;
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(`${note.ruleId} is ${note.state === "HUMAN_REVIEW_REQUIRED" ? "Human review" : note.state}`);
  }
  return `Regulatory state: ${parts.join(", ")}. Not a ranked destination.`;
}

function sentences(text: string): string[] {
  const parts = text.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g);
  if (!parts) return [];
  return parts.map((part) => part.trim()).filter((part) => part.length > 0);
}

function inOrder(source: string[], chosen: string[]): string[] {
  const wanted = new Set(chosen);
  return source.filter((sentence) => wanted.has(sentence));
}

function joinUnique(items: string[]): string {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    if (seen.has(item)) continue;
    seen.add(item);
    result.push(item);
  }
  return result.join(" ");
}

function unique(items: string[]): string[] {
  return [...new Set(items)];
}

function joinNames(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}
