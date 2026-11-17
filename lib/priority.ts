export const PRIORITY_ORDER = ["P1", "P2", "P3", "P4"] as const;

export type PriorityCode = (typeof PRIORITY_ORDER)[number];

const SHORT_NAME: Record<PriorityCode, string> = {
  P1: "Protect if feasible",
  P2: "High value",
  P3: "Recoverable",
  P4: "Combine or cancel first",
};

export function isPriorityCode(value: string | null | undefined): value is PriorityCode {
  return value === "P1" || value === "P2" || value === "P3" || value === "P4";
}

export function priorityName(code: string | null | undefined): string {
  if (!isPriorityCode(code)) return "No priority";
  return SHORT_NAME[code];
}
