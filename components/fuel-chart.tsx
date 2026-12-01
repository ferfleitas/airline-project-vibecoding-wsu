import type { OptionView } from "@/lib/server/model";
import { shortLabel } from "@/lib/comparison";
import { Icon } from "./icons";

/** Fuel margin of each option on one scale with a zero line. Every bar is labelled, so colour is not needed to read it. */
export function FuelChart({ options }: { options: OptionView[] }) {
  const rows = options
    .flatMap((o) => (o.fuelMarginMin === null ? [] : [{ id: o.id, name: shortLabel(o), value: o.fuelMarginMin, blocked: o.effectiveBlocked }]))
    .sort((a, b) => b.value - a.value);
  if (rows.length === 0) return null;
  const min = Math.min(0, ...rows.map((r) => r.value));
  const max = Math.max(0, ...rows.map((r) => r.value));
  const at = (v: number) => ((v - min) / (max - min || 1)) * 100;

  return (
    <section className="card" aria-labelledby="fuel-heading">
      <h2 id="fuel-heading" className="h2">
        Fuel margin by option
      </h2>
      <p className="mt-1 text-caption text-muted">
        Minutes of fuel left, from the 12:20 reading. Left of the zero line there is not enough fuel.
        {rows.some((r) => r.id === "hold") ? " Hold shows what is left after the wait; landing at MCI depends on clearance." : ""}
      </p>
      <ul className="mt-4 space-y-2">
        {rows.map((r) => (
          <li key={r.id} className="grid grid-cols-[minmax(5rem,13rem)_1fr_6.5rem] items-center gap-3 text-caption">
            <span className="font-medium text-ink">{r.name}</span>
            <span className="relative block h-5" aria-hidden="true">
              <span
                className={`absolute top-1 h-3 ${r.value < 0 ? "rounded-l bg-critical" : "rounded-r bg-primary"}`}
                style={{ left: `${at(Math.min(0, r.value))}%`, width: `${Math.abs(at(r.value) - at(0))}%` }}
              />
              <span className="absolute inset-y-0 w-px bg-ink" style={{ left: `${at(0)}%` }} />
            </span>
            <span className={`flex items-center gap-1 whitespace-nowrap font-semibold ${r.value < 0 ? "text-critical-ink" : "text-ink"}`}>
              {r.blocked ? <Icon name="blocked" className="h-3 w-3" /> : null}
              {r.value} min
              {r.blocked ? <span className="sr-only">, blocked</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
