import type { Authority, Evidence } from "@/lib/contract";
import { parseExecution, type ExecutionState } from "@/lib/execution-state";
import type { OpenConflict } from "@/lib/open-conflicts";
import type { OptionId, RegulatoryState } from "@/lib/regulatory-engine";

export const EXPORT_KIND = "southwest-mci-agent-shared-state";

export type ExportedAgent = {
  id: string;
  name: string;
  role: string;
  authority: Authority;
  rules: string[];
  finding: string;
  recommendation: string;
  evidence: Evidence[];
  unknowns: string[];
  humanCounterpart: string;
  customized: boolean;
};

export type ExportedOption = {
  id: OptionId;
  title: string;
  visible: boolean;
  recommended: boolean;
  regulatoryState: RegulatoryState;
  ranked: boolean;
  missingInputs: string[];
};

export type ExportedProfile = {
  id: string;
  name: string;
  role: string;
  rules: string[];
  document: Record<string, unknown>;
  updatedAt: string;
};

export type ConsoleExport = {
  kind: typeof EXPORT_KIND;
  exportedAt: string;
  note: string;
  versions: { rules: string; system: string; seed: string };
  agents: ExportedAgent[];
  orchestrator: {
    rankedOptionId: OptionId | null;
    options: ExportedOption[];
    known: string[];
    unknowns: string[];
  };
  conflicts: OpenConflict[];
  execution: ExecutionState;
  savedProfiles: ExportedProfile[];
};

const AUTHORITIES: readonly Authority[] = ["event_producer", "hard_block", "soft_recommend", "coordinates", "human_decides"];
const STATES: readonly RegulatoryState[] = ["COMPLIANT", "AT_RISK", "NONCOMPLIANT", "UNKNOWN", "HUMAN_REVIEW_REQUIRED"];
const OPTION_IDS: readonly OptionId[] = ["hold-mci", "divert-stl", "return-den"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === "string";
}

function isTextList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isText);
}

function isListOf<T>(value: unknown, guard: (item: unknown) => item is T): value is T[] {
  return Array.isArray(value) && value.every(guard);
}

function isAuthority(value: unknown): value is Authority {
  return AUTHORITIES.some((item) => item === value);
}

function isState(value: unknown): value is RegulatoryState {
  return STATES.some((item) => item === value);
}

function isOptionId(value: unknown): value is OptionId {
  return OPTION_IDS.some((item) => item === value);
}

function isEvidence(value: unknown): value is Evidence {
  return isRecord(value) && isText(value.source) && isText(value.ref) && isText(value.statement);
}

export function isExportedAgent(value: unknown): value is ExportedAgent {
  return isRecord(value)
    && isText(value.id)
    && isText(value.name)
    && isText(value.role)
    && isAuthority(value.authority)
    && isTextList(value.rules)
    && isText(value.finding)
    && isText(value.recommendation)
    && isListOf(value.evidence, isEvidence)
    && isTextList(value.unknowns)
    && isText(value.humanCounterpart)
    && typeof value.customized === "boolean";
}

export function isExportedOption(value: unknown): value is ExportedOption {
  return isRecord(value)
    && isOptionId(value.id)
    && isText(value.title)
    && typeof value.visible === "boolean"
    && typeof value.recommended === "boolean"
    && isState(value.regulatoryState)
    && typeof value.ranked === "boolean"
    && isTextList(value.missingInputs);
}

function isReading(value: unknown): value is { source: string; value: string } {
  return isRecord(value) && isText(value.source) && isText(value.value);
}

export function isOpenConflict(value: unknown): value is OpenConflict {
  return isRecord(value)
    && isText(value.id)
    && isText(value.title)
    && isText(value.scope)
    && isText(value.summary)
    && isText(value.detail)
    && (value.kind === "station" || value.kind === "source")
    && isListOf(value.readings, isReading)
    && (value.note === undefined || isText(value.note));
}

function isProfile(value: unknown): value is ExportedProfile {
  return isRecord(value)
    && isText(value.id)
    && isText(value.name)
    && isText(value.role)
    && isTextList(value.rules)
    && isRecord(value.document)
    && isText(value.updatedAt);
}

function isExecution(value: unknown): value is ExecutionState {
  if (!isRecord(value)) return false;
  try {
    const parsed = parseExecution(value);
    return parsed.paused === value.paused
      && parsed.denVisible === value.denVisible
      && parsed.selectedOption === value.selectedOption
      && parsed.rationale === value.rationale
      && (value.decision === null || isRecord(value.decision));
  } catch {
    return false;
  }
}

export function isConsoleExport(value: unknown): value is ConsoleExport {
  if (!isRecord(value) || value.kind !== EXPORT_KIND) return false;
  if (!isText(value.exportedAt) || !isText(value.note)) return false;
  const versions = value.versions;
  if (!isRecord(versions) || !isText(versions.rules) || !isText(versions.system) || !isText(versions.seed)) return false;
  const orchestrator = value.orchestrator;
  if (!isRecord(orchestrator)) return false;
  return (orchestrator.rankedOptionId === null || isOptionId(orchestrator.rankedOptionId))
    && isListOf(orchestrator.options, isExportedOption)
    && isTextList(orchestrator.known)
    && isTextList(orchestrator.unknowns)
    && isListOf(value.agents, isExportedAgent)
    && isListOf(value.conflicts, isOpenConflict)
    && isExecution(value.execution)
    && isListOf(value.savedProfiles, isProfile);
}

export function exportFileName(exportedAt: string): string {
  const stamp = exportedAt.replace(/\.\d+Z$/, "Z").replace(/:/g, "-");
  return `mci-agents-shared-state-${stamp}.json`;
}
