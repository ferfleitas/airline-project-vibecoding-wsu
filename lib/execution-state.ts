import type { OptionId } from "@/lib/regulatory-engine";

export type RecordedChoice = {
  optionId: OptionId;
  rationale: string;
  recordedAt: string;
};

export type ExecutionState = {
  paused: boolean;
  denVisible: boolean;
  selectedOption: OptionId | null;
  rationale: string;
  decision: RecordedChoice | null;
};

export const OPTION_TITLE: Record<OptionId, string> = {
  "hold-mci": "Hold or continue to MCI",
  "divert-stl": "Divert to STL",
  "return-den": "Return to DEN",
};

const OPTION_IDS: readonly OptionId[] = ["hold-mci", "divert-stl", "return-den"];

export function defaultExecution(): ExecutionState {
  return {
    paused: false,
    denVisible: false,
    selectedOption: null,
    rationale: "",
    decision: null,
  };
}

export function isOptionId(value: unknown): value is OptionId {
  return typeof value === "string" && OPTION_IDS.some((id) => id === value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readChoice(value: unknown): RecordedChoice | null {
  if (value === null || value === undefined) return null;
  if (!isRecord(value) || !isOptionId(value.optionId)) {
    throw new Error("Recorded decision needs an option of hold-mci, divert-stl, or return-den");
  }
  if (typeof value.rationale !== "string" || value.rationale.trim().length === 0) {
    throw new Error("Recorded decision needs a rationale");
  }
  if (typeof value.recordedAt !== "string" || value.recordedAt.trim().length === 0) {
    throw new Error("Recorded decision needs a time");
  }
  return {
    optionId: value.optionId,
    rationale: value.rationale.trim().slice(0, 2000),
    recordedAt: value.recordedAt.trim().slice(0, 80),
  };
}

export function parseExecution(value: unknown): ExecutionState {
  const base = defaultExecution();
  if (!isRecord(value)) return base;
  return {
    paused: typeof value.paused === "boolean" ? value.paused : base.paused,
    denVisible: typeof value.denVisible === "boolean" ? value.denVisible : base.denVisible,
    selectedOption: value.selectedOption === null || value.selectedOption === undefined
      ? null
      : isOptionId(value.selectedOption) ? value.selectedOption : null,
    rationale: typeof value.rationale === "string" ? value.rationale.slice(0, 2000) : "",
    decision: readChoice(value.decision),
  };
}

export function executionPatch(value: unknown): Partial<ExecutionState> {
  if (!isRecord(value)) throw new Error("Runtime state must be a JSON object");
  const patch: Partial<ExecutionState> = {};
  if ("paused" in value) {
    if (typeof value.paused !== "boolean") throw new Error("paused must be true or false");
    patch.paused = value.paused;
  }
  if ("denVisible" in value) {
    if (typeof value.denVisible !== "boolean") throw new Error("denVisible must be true or false");
    patch.denVisible = value.denVisible;
  }
  if ("selectedOption" in value) {
    if (value.selectedOption !== null && !isOptionId(value.selectedOption)) {
      throw new Error("selectedOption must be hold-mci, divert-stl, return-den, or null");
    }
    patch.selectedOption = value.selectedOption;
  }
  if ("rationale" in value) {
    if (typeof value.rationale !== "string") throw new Error("rationale must be text");
    patch.rationale = value.rationale.slice(0, 2000);
  }
  if ("decision" in value) {
    patch.decision = readChoice(value.decision);
  }
  return patch;
}
