"use client";

import { useEffect, useRef, useState } from "react";
import { decide } from "@/app/actions/suggestions";
import type { Column, ComparedOption, Comparison } from "@/lib/comparison";
import { Icon } from "./icons";
import { VERDICT, VerdictBadge } from "./ui";

interface Props {
  decisionId: string;
  fingerprint: string;
  comparison: Comparison;
  recommendedId: string | null;
  lowConfidence: boolean;
  confidence: number;
  threshold: number;
  canDecide: boolean;
  canEscalate: boolean;
  /** Shown instead of the buttons when this person cannot act. */
  readOnlyNote: string;
}

const fuelText = (o: ComparedOption) =>
  [o.fuelMarginMin !== null ? `${o.fuelMarginMin} min fuel margin` : "", o.flightMinutes ? `${o.flightMinutes} min flight` : ""].filter(Boolean).join(" · ");

function OptionPicker({ option, selected, pick, lowConfidence, compact }: { option: ComparedOption; selected: boolean; pick: ((id: string) => void) | null; lowConfidence: boolean; compact: boolean }) {
  const body = (
    <>
      <span className="flex items-start gap-2">
        {pick ? (
          <span aria-hidden="true" className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border ${selected ? "border-primary bg-primary text-on-primary" : "border-faint"}`}>
            {selected ? <Icon name="check" className="h-3 w-3" /> : null}
          </span>
        ) : null}
        <span className="text-ui font-semibold text-ink">{compact ? option.short : option.label}</span>
      </span>
      {option.recommended ? (
        <span className={`mt-1.5 block text-caption font-semibold leading-snug ${lowConfidence ? "text-caution-ink" : "text-primary"}`}>
          {lowConfidence ? "Recommended, low confidence" : "Recommended"}
        </span>
      ) : null}
      {option.releasedBy ? <span className="mt-1.5 block text-caption font-medium text-caution-ink">Block released by {option.releasedBy}</span> : null}
      {!compact ? <span className="mt-1.5 block text-caption font-normal text-muted">{option.description}</span> : null}
    </>
  );
  const style = `block w-full rounded-control border p-2.5 text-left ${selected && pick ? "border-primary bg-primary-tint" : "border-hairline bg-canvas"}`;
  return pick ? (
    <button type="button" aria-pressed={selected} onClick={() => pick(option.id)} className={`${style} hover:border-primary`}>
      {body}
    </button>
  ) : (
    <div className={style}>{body}</div>
  );
}

function Facts({ column }: { column: Column }) {
  const fuel = column.options.some((o) => fuelText(o));
  const costs = [...new Set(column.options.map((o) => o.cost))];
  return (
    <div className="space-y-2 text-caption text-body">
      {fuel ? (
        <ul className="space-y-0.5">
          {column.options.map((o) => (
            <li key={o.id}>
              {column.options.length > 1 ? <span className="font-semibold text-ink">{o.short}: </span> : null}
              {fuelText(o) || "No flight figures"}
            </li>
          ))}
        </ul>
      ) : null}
      <p>
        <span className="text-muted">Cost: </span>
        {costs.join(" · ")}
      </p>
    </div>
  );
}

function NoteList({ notes }: { notes: { options: string; note: string }[] }) {
  return (
    <ul className="space-y-1 text-caption text-body">
      {notes.map((n) => (
        <li key={n.note}>
          {notes.length > 1 ? <span className="font-semibold text-ink">{n.options}: </span> : null}
          {n.note}
        </li>
      ))}
    </ul>
  );
}

const sharedNote = (c: Column) =>
  c.options.length < 2 ? null : `${c.options.length} options with identical checks.${c.options.some((o) => o.fuelMarginMin !== null) ? " They differ in fuel margin and flight time." : ""}`;

/** The comparison table, the chosen option and the decision itself, with a confirmation before it closes. */
export function DecisionWorkspace(props: Props) {
  const { comparison, recommendedId, lowConfidence, canDecide, canEscalate } = props;
  const { rows, columns } = comparison;
  const options = columns.flatMap((c) => c.options);
  const [selectedId, setSelectedId] = useState(recommendedId ?? "");
  const [open, setOpen] = useState<{ row: number; column: number } | null>(null);
  const [mode, setMode] = useState<"accept" | "reject" | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  const selected = options.find((o) => o.id === selectedId) ?? null;
  const selectedColumn = columns.find((c) => c.options.some((o) => o.id === selectedId));
  const recommended = options.find((o) => o.recommended) ?? null;
  const gaps = (verdict: "unknown" | "risk") => rows.filter((_, i) => selectedColumn?.cells[i]?.verdict === verdict).map((r) => r.name);
  const pick = canDecide ? setSelectedId : null;
  const note = open ? columns[open.column]?.cells[open.row] : null;
  const widthOf = (c: Column) => (c.options.length > 1 ? 1.7 : 1);
  const weight = columns.reduce((sum, c) => sum + widthOf(c), 0);

  useEffect(() => {
    if (mode) dialog.current?.showModal();
    else dialog.current?.close();
  }, [mode]);

  return (
    <form action={decide} className="space-y-4">
      <input type="hidden" name="decisionId" value={props.decisionId} />
      <input type="hidden" name="fingerprint" value={props.fingerprint} />
      <input type="hidden" name="back" value={`/suggestions/${props.decisionId}`} />
      <input type="hidden" name="optionId" value={selectedId} />

      <section className="card" aria-labelledby="compare-heading">
        <h2 id="compare-heading" className="h2">
          Compare the options
        </h2>
        <p className="mt-1 text-caption text-muted">
          {pick ? "Choose an option at the top of its column. " : ""}Select any check to read the agent&apos;s note.
        </p>

        {columns.length === 0 ? <p className="mt-4 rounded-control bg-critical-tint px-4 py-3 text-ui text-critical-ink">Every option is blocked. See the blocked options below.</p> : null}

        {/* Wide screens: a table. */}
        {columns.length ? (
          <div className="mt-4 hidden overflow-x-auto md:block">
            <table className="w-full table-fixed border-separate border-spacing-x-2 border-spacing-y-1" style={{ minWidth: 150 + weight * 160 }}>
              {/* A shared column holds several option buttons, so it gets more room. */}
              <colgroup>
                <col style={{ width: "14%" }} />
                {columns.map((c) => (
                  <col key={c.options[0].id} style={{ width: `${(86 * widthOf(c)) / weight}%` }} />
                ))}
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">Check</span>
                  </th>
                  {columns.map((c) => (
                    <th scope="col" key={c.options[0].id} className="pb-2 text-left align-top">
                      <div className={c.options.length > 1 ? "grid grid-cols-2 gap-1.5" : ""}>
                        {c.options.map((o) => (
                          <OptionPicker key={o.id} option={o} selected={o.id === selectedId} pick={pick} lowConfidence={lowConfidence} compact={c.options.length > 1} />
                        ))}
                      </div>
                      {sharedNote(c) ? <p className="mt-1.5 text-caption font-normal text-muted">{sharedNote(c)}</p> : null}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row" className="py-1 text-left align-top text-caption font-semibold text-ink">
                    Figures
                  </th>
                  {columns.map((c) => (
                    <td key={c.options[0].id} className="py-1 align-top">
                      <Facts column={c} />
                    </td>
                  ))}
                </tr>
                {rows.map((r, row) => (
                  <tr key={r.agentId}>
                    <th scope="row" className="text-left align-middle">
                      <span className="block text-caption font-semibold text-ink">{r.name}</span>
                      {r.differs && columns.length > 1 ? <span className="block text-caption font-normal text-muted">Differs</span> : null}
                    </th>
                    {columns.map((c, column) => {
                      const cell = c.cells[row];
                      if (!cell) return <td key={c.options[0].id} className="px-2.5 text-caption text-muted">Not checked</td>;
                      const v = VERDICT[cell.verdict];
                      const active = open?.row === row && open.column === column;
                      return (
                        <td key={c.options[0].id}>
                          <button
                            type="button"
                            aria-expanded={active}
                            aria-label={`${r.name}, ${c.options.map((o) => o.short).join(", ")}: ${v.label}. Read the note`}
                            onClick={() => setOpen(active ? null : { row, column })}
                            className={`flex min-h-9 w-full items-center gap-2 rounded-control border px-2.5 text-caption font-semibold ${v.style} ${active ? "ring-2 ring-primary" : ""}`}
                          >
                            <Icon name={v.icon} />
                            {v.label}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <div aria-live="polite">
              {open && note ? (
                <div className="mt-3 rounded-control bg-surface p-4">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="text-ui font-semibold text-ink">
                      {rows[open.row].name} on {columns[open.column].options.map((o) => o.short).join(", ")}
                    </span>
                    <VerdictBadge value={note.verdict} />
                  </div>
                  <NoteList notes={note.notes} />
                  <p className="mt-2 text-caption text-muted">Simulated agent note: rule-based code, no language model.</p>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Phones: one card per column. */}
        <div className="mt-4 space-y-3 md:hidden">
          {columns.map((c) => (
            <div key={c.options[0].id} className="space-y-3 rounded-control border border-hairline p-3">
              <div className={c.options.length > 1 ? "grid grid-cols-2 gap-1.5" : ""}>
                {c.options.map((o) => (
                  <OptionPicker key={o.id} option={o} selected={o.id === selectedId} pick={pick} lowConfidence={lowConfidence} compact={c.options.length > 1} />
                ))}
              </div>
              {sharedNote(c) ? <p className="text-caption text-muted">{sharedNote(c)}</p> : null}
              <Facts column={c} />
              <details>
                <summary className="flex min-h-9 cursor-pointer flex-wrap items-center gap-1.5 text-caption font-medium text-primary">
                  Checks:
                  {(["not_viable", "risk", "unknown", "ok"] as const).map((v) =>
                    c.tally[v] ? (
                      <span key={v} className={`badge border ${VERDICT[v].style}`}>
                        <Icon name={VERDICT[v].icon} className="h-3 w-3" />
                        {c.tally[v]} {VERDICT[v].label}
                      </span>
                    ) : null,
                  )}
                </summary>
                <ul className="mt-2 divide-y divide-hairline">
                  {rows.map((r, row) => {
                    const cell = c.cells[row];
                    return cell ? (
                      <li key={r.agentId} className="space-y-1 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-caption font-semibold text-ink">{r.name}</span>
                          <VerdictBadge value={cell.verdict} />
                        </div>
                        <NoteList notes={cell.notes} />
                      </li>
                    ) : null;
                  })}
                </ul>
              </details>
            </div>
          ))}
        </div>
      </section>

      {canDecide || canEscalate ? (
        <div className="z-10 space-y-3 rounded-card border border-hairline bg-canvas p-4 shadow-lg md:sticky md:bottom-4">
          <div className="flex flex-wrap items-center gap-3">
            <textarea name="comment" rows={1} maxLength={500} aria-label="Comment or reason" placeholder="Comment or reason (optional)" className="field min-w-52 flex-1" />
            {canDecide ? (
              <button type="button" onClick={() => setMode("reject")} className="btn-quiet-danger">
                Reject
              </button>
            ) : null}
            {canEscalate ? (
              <button type="submit" name="mode" value="escalate" className="btn-secondary">
                Escalate to COO
              </button>
            ) : null}
            {canDecide ? (
              <button type="button" disabled={!selected} onClick={() => setMode("accept")} className="btn-primary">
                {selected ? `Accept: ${selected.label}` : "Choose an option first"}
              </button>
            ) : null}
          </div>
          {!canDecide ? <p className="text-caption text-muted">Only an administrator can decide this one. You can send it to them.</p> : null}
        </div>
      ) : (
        <p className="text-ui text-muted">{props.readOnlyNote}</p>
      )}

      <dialog ref={dialog} onClose={() => setMode(null)} aria-labelledby="confirm-heading" className="!m-auto w-[min(32rem,calc(100vw-2rem))] rounded-card border border-hairline bg-canvas p-0 text-body backdrop:bg-black/50">
        {mode ? (
          <div className="space-y-3 p-5">
            <h2 id="confirm-heading" className="h2">
              {mode === "accept" ? "Accept this option?" : "Reject this suggestion?"}
            </h2>
            {mode === "accept" && selected ? (
              <>
                <p className="text-title text-ink">{selected.label}</p>
                {gaps("unknown").length ? (
                  <p className="rounded-control border border-dashed border-muted/60 bg-surface-raised px-3 py-2 text-caption">
                    <span className="font-semibold text-ink">{gaps("unknown").length} unknown: </span>
                    {gaps("unknown").join(", ")}
                  </p>
                ) : null}
                {gaps("risk").length ? (
                  <p className="rounded-control bg-caution-tint px-3 py-2 text-caption text-caution-ink">
                    <span className="font-semibold">{gaps("risk").length} at risk: </span>
                    {gaps("risk").join(", ")}
                  </p>
                ) : null}
                {selected.recommended && lowConfidence ? (
                  <p className="text-caption">
                    Confidence {props.confidence.toFixed(2)} is below the {props.threshold.toFixed(2)} threshold.
                  </p>
                ) : null}
                {!selected.recommended && recommended ? <p className="text-caption">This is not the recommended option ({recommended.label}).</p> : null}
                {selected.fuelMarginMin !== null ? <p className="text-caption">Fuel figures are the 12:20 reading.</p> : null}
              </>
            ) : null}
            <p className="text-ui font-medium text-ink">Once confirmed, the decision is closed. Nobody can reopen it by hand; it only returns for review if its inputs change.</p>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button type="button" onClick={() => setMode(null)} className="btn-secondary" autoFocus>
                Go back
              </button>
              <button type="submit" name="mode" value={mode} className={mode === "accept" ? "btn-primary" : "btn-danger"}>
                {mode === "accept" ? "Confirm and accept" : "Confirm rejection"}
              </button>
            </div>
          </div>
        ) : null}
      </dialog>
    </form>
  );
}
