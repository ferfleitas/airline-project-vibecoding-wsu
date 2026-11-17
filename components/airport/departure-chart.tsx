"use client";

import { priorityName } from "@/lib/priority";
import type { ScheduleFlight } from "@/lib/seed-types";

const LAYERS = ["P1", "P2", "P3", "P4", "other"] as const;

const LAYER_COLOR: Record<(typeof LAYERS)[number], string> = {
  P1: "var(--chart-p1)",
  P2: "var(--chart-p2)",
  P3: "var(--chart-p3)",
  P4: "var(--chart-p4)",
  other: "var(--chart-other)",
};

export type HourBucket = {
  hour: number;
  label: string;
  P1: number;
  P2: number;
  P3: number;
  P4: number;
  other: number;
  total: number;
  hasA31: boolean;
};

export function departureHour(display: string): number | null {
  const match = display.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const meridiem = match[3].toUpperCase();
  if (meridiem === "AM" && hour === 12) hour = 0;
  if (meridiem === "PM" && hour !== 12) hour += 12;
  if (hour < 0 || hour > 23) return null;
  return hour;
}

export function hourBuckets(flights: ScheduleFlight[]): HourBucket[] {
  const map = new Map<number, HourBucket>();
  for (const flight of flights) {
    const hour = departureHour(flight.departDisplay);
    if (hour === null) continue;
    const bucket = map.get(hour) ?? emptyBucket(hour);
    const key = flight.priority === "P1" || flight.priority === "P2" || flight.priority === "P3" || flight.priority === "P4" ? flight.priority : "other";
    bucket[key] += 1;
    bucket.total += 1;
    if (flight.aircraftId === "A31") bucket.hasA31 = true;
    map.set(hour, bucket);
  }
  const hours = [...map.keys()];
  if (hours.length === 0) return [];
  const start = Math.min(...hours);
  const end = Math.max(...hours);
  const filled: HourBucket[] = [];
  for (let hour = start; hour <= end; hour += 1) {
    filled.push(map.get(hour) ?? emptyBucket(hour));
  }
  return filled;
}

export function DepartureChart({
  buckets,
  activeHour,
  onSelectHour,
}: {
  buckets: HourBucket[];
  activeHour: number | null;
  onSelectHour: (hour: number) => void;
}) {
  const max = Math.max(1, ...buckets.map((bucket) => bucket.total));

  return (
    <section className="rounded-2xl bg-canvas p-4 shadow-sm" aria-labelledby="departure-chart-title">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="departure-chart-title" className="text-[19px] font-semibold text-ink">Departures by hour</h2>
          <p className="text-[12px] text-muted">Each bar is one hour. The color is how the schedule says to treat the flight. Select a bar to filter the bank.</p>
        </div>
        <div className="flex flex-wrap gap-3 text-[12px] text-muted">
          <Legend swatch={LAYER_COLOR.P1} label={`P1 ${priorityName("P1")}`} />
          <Legend swatch={LAYER_COLOR.P2} label={`P2 ${priorityName("P2")}`} />
          <Legend swatch={LAYER_COLOR.P3} label={`P3 ${priorityName("P3")}`} />
          <Legend swatch={LAYER_COLOR.P4} label={`P4 ${priorityName("P4")}`} />
        </div>
      </div>
      <div className="flex h-44 items-end gap-1" role="group" aria-label="MCI departures by hour">
        {buckets.map((bucket) => {
          const active = activeHour === bucket.hour;
          return (
            <button
              key={bucket.hour}
              type="button"
              aria-pressed={active}
              aria-label={`${bucket.label}, ${bucket.total} ${bucket.total === 1 ? "departure" : "departures"}`}
              onClick={() => onSelectHour(bucket.hour)}
              className={`flex h-full min-w-0 flex-1 flex-col items-center rounded-md px-0.5 ${active ? "bg-primary-tint" : "hover:bg-surface"}`}
            >
              <span className="font-mono text-[10px] leading-none text-muted">{bucket.total > 0 ? bucket.total : ""}</span>
              <span className="mt-1 flex w-full flex-1 items-end justify-center">
                <span className="flex w-full max-w-6 flex-col-reverse overflow-hidden rounded-t-md" style={{ height: `${bucket.total === 0 ? 0 : Math.max(8, (bucket.total / max) * 100)}%` }}>
                  {LAYERS.map((layer) =>
                    bucket[layer] > 0 ? <span key={layer} className="block w-full" style={{ flexGrow: bucket[layer], backgroundColor: LAYER_COLOR[layer], minHeight: 2 }} /> : null,
                  )}
                </span>
              </span>
              <span className="mt-1 font-mono text-[10px] leading-none text-muted">{bucket.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Legend({ swatch, label }: { swatch: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: swatch }} />
      {label}
    </span>
  );
}

function emptyBucket(hour: number): HourBucket {
  return { hour, label: hourLabel(hour), P1: 0, P2: 0, P3: 0, P4: 0, other: 0, total: 0, hasA31: false };
}

function hourLabel(hour: number): string {
  const meridiem = hour >= 12 ? "p" : "a";
  const face = hour % 12 === 0 ? 12 : hour % 12;
  return `${face}${meridiem}`;
}
