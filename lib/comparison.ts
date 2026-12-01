/**
 * Turns the options of one decision into a table: one row per agent, one column per
 * distinct set of checks. Options whose checks agree share a column. Pure code.
 */
import type { AgentId, Verdict } from "./engine/types";
import type { DecisionView, OptionView } from "./server/model";

export interface ComparedOption {
  id: string;
  label: string;
  /** Station code for a diversion, otherwise the full label. */
  short: string;
  description: string;
  cost: string;
  flightMinutes: number | null;
  fuelMarginMin: number | null;
  recommended: boolean;
  releasedBy: string | null;
}

export interface Cell {
  verdict: Verdict;
  /** One entry per distinct note, with the options it applies to. */
  notes: { options: string; note: string }[];
}

export interface Column {
  options: ComparedOption[];
  /** Same order as the rows. null: this agent does not check these options. */
  cells: (Cell | null)[];
  tally: Record<Verdict, number>;
}

export interface Row {
  agentId: AgentId;
  name: string;
  /** The columns do not all agree on this check. */
  differs: boolean;
}

export interface Comparison {
  rows: Row[];
  columns: Column[];
}

export const shortLabel = (o: { id: string; label: string }) => (o.id.startsWith("divert_") ? o.id.slice("divert_".length) : o.label);

const signature = (o: OptionView) => JSON.stringify(o.checks.map((c) => [c.agentId, c.verdict]));

/**
 * Compares the options that can be chosen (blocked ones are listed apart). With a
 * recommendation the columns follow the ranking; without one they keep their order.
 */
export function compareOptions(decision: DecisionView, nameOf: (id: AgentId) => string): Comparison {
  const open = decision.options.filter((o) => !o.effectiveBlocked);
  const ranked = decision.recommendedOptionId
    ? [...open].sort((a, b) => Number(b.id === decision.recommendedOptionId) - Number(a.id === decision.recommendedOptionId) || b.score - a.score)
    : open;

  const groups = new Map<string, OptionView[]>();
  for (const o of ranked) groups.set(signature(o), [...(groups.get(signature(o)) ?? []), o]);

  const agents = [...new Set(ranked.flatMap((o) => o.checks.map((c) => c.agentId)))];

  const columns: Column[] = [...groups.values()].map((options) => {
    const cells = agents.map((agentId): Cell | null => {
      const found = options.flatMap((o) => o.checks.filter((c) => c.agentId === agentId).map((c) => ({ option: shortLabel(o), check: c })));
      if (found.length === 0) return null;
      const notes = new Map<string, string[]>();
      for (const f of found) notes.set(f.check.note, [...(notes.get(f.check.note) ?? []), f.option]);
      return { verdict: found[0].check.verdict, notes: [...notes].map(([note, names]) => ({ options: names.join(", "), note })) };
    });
    const tally: Record<Verdict, number> = { ok: 0, risk: 0, unknown: 0, not_viable: 0 };
    for (const cell of cells) if (cell) tally[cell.verdict] += 1;
    return {
      cells,
      tally,
      options: options.map((o) => ({
        id: o.id,
        label: o.label,
        short: shortLabel(o),
        description: o.description,
        cost: o.cost,
        flightMinutes: o.flightMinutes,
        fuelMarginMin: o.fuelMarginMin,
        recommended: o.id === decision.recommendedOptionId,
        releasedBy: o.release?.by ?? null,
      })),
    };
  });

  const rows = agents.map((agentId, i) => ({
    agentId,
    name: nameOf(agentId),
    differs: new Set(columns.map((c) => c.cells[i]?.verdict ?? "none")).size > 1,
  }));

  return { rows, columns };
}
