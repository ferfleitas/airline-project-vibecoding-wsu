"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { DepartureChart, departureHour, hourBuckets } from "@/components/airport/departure-chart";
import { ConsoleShell } from "@/components/shell/console-shell";
import { Icon } from "@/components/shell/icon";
import { priorityName } from "@/lib/priority";
import type { ScheduleFile } from "@/lib/load-seed";
import type { ScheduleFlight } from "@/lib/seed-types";

type FilterId = "all" | "P1" | "P2" | "P3" | "P4";

const FILTERS: { id: FilterId; label: string }[] = [
  { id: "all", label: "All flights" },
  { id: "P1", label: `P1 · ${priorityName("P1")}` },
  { id: "P2", label: `P2 · ${priorityName("P2")}` },
  { id: "P3", label: `P3 · ${priorityName("P3")}` },
  { id: "P4", label: `P4 · ${priorityName("P4")}` },
];

export function AirportBoard({
  schedule,
  approvals,
}: {
  schedule: ScheduleFile;
  approvals: number;
}) {
  const params = useSearchParams();
  const requested = params.get("q") ?? "";
  const [query, setQuery] = useState(requested);

  useEffect(() => {
    setQuery(requested);
  }, [requested]);
  const [filter, setFilter] = useState<FilterId>("all");
  const opening = schedule.flights.find((flight) => departureHour(flight.departDisplay) === 12) ?? schedule.flights[0];
  const [selectedId, setSelectedId] = useState(opening?.aircraftId ?? "");
  const [inspecting, setInspecting] = useState(false);
  const [hour, setHour] = useState<number | null>(null);
  const [view, setView] = useState<"noon" | "bank" | "hour">(requested ? "bank" : "noon");

  useEffect(() => {
    if (requested) setView("bank");
    const match = schedule.flights.find((flight) => flight.aircraftId.toLowerCase() === requested.trim().toLowerCase());
    if (match) setSelectedId(match.aircraftId);
  }, [requested, schedule.flights]);

  const counts = useMemo(() => countPriorities(schedule.flights), [schedule.flights]);
  const spotlight = useMemo(() => schedule.flights.filter((flight) => departureHour(flight.departDisplay) === 12), [schedule.flights]);
  const buckets = useMemo(() => hourBuckets(schedule.flights), [schedule.flights]);
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return schedule.flights.filter((flight) => {
      if (hour !== null && departureHour(flight.departDisplay) !== hour) return false;
      if (filter !== "all" && flight.priority !== filter) return false;
      if (!needle) return true;
      const haystack = `${flight.number} ${flight.destinationCode} ${flight.destinationRaw} ${flight.aircraftId} ${flight.aircraftType} ${flight.crew} ${flight.priority ?? ""}`.toLowerCase();
      return haystack.includes(needle);
    });
  }, [schedule.flights, query, filter, hour]);
  const selected = schedule.flights.find((flight) => flight.aircraftId === selectedId) ?? schedule.flights[0] ?? null;

  function inspect(aircraftId: string) {
    setSelectedId(aircraftId);
    setInspecting(true);
  }

  return (
    <ConsoleShell
      active="airport"
      approvals={approvals}
      inspector={selected ? <FlightInspector flight={selected} /> : null}
      inspectorOpen={inspecting}
      onInspectorOpenChange={setInspecting}
    >
      <div className="mx-auto flex w-full max-w-[1720px] flex-col gap-5 px-4 py-5 lg:px-6">
        <h1 className="flex flex-wrap items-baseline gap-x-3 text-[22px] font-semibold tracking-tight text-ink">
          <span>Airport</span>
          <span className="font-mono text-[13px] font-medium text-muted">{schedule.operatingWindow}</span>
        </h1>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline">
          <div className="flex flex-wrap items-center gap-4">
            {([
              ["noon", "grid_view", "Noon departures"],
              ["bank", "list_alt", "Departure bank"],
              ["hour", "bar_chart", "Departures by hour"],
            ] as const).map(([id, icon, label]) => (
              <button key={id} type="button" onClick={() => setView(id)} className={`inline-flex items-center gap-1.5 border-b-2 pb-2.5 text-[14px] ${view === id ? "border-primary font-semibold text-primary" : "border-transparent text-muted hover:text-ink"}`}>
                <Icon name={icon} className="text-[18px]" />
                {label}
                {id === "bank" ? <span className="rounded-full bg-surface-raised px-1.5 py-0.5 text-[11px] text-faint">{schedule.flights.length}</span> : null}
              </button>
            ))}
          </div>
        </div>

        {view === "noon" ? (
          <section>
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-[19px] font-semibold text-ink">Noon departures</h2>
                <p className="text-[12px] text-muted">Flights the schedule places from 12:00 through 12:59.</p>
              </div>
              <div className="flex flex-wrap gap-3 text-[12px] text-muted">
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-primary" />P1 protect if feasible</span>
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-primary-container" />P2 high value</span>
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-faint" />P3 recoverable</span>
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-action" />P4 combine first</span>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {spotlight.map((flight) => (
                <FlightCard key={flight.aircraftId} flight={flight} selected={selected?.aircraftId === flight.aircraftId} onSelect={() => inspect(flight.aircraftId)} />
              ))}
            </div>
          </section>
        ) : null}

        {view === "hour" ? (
          <DepartureChart
            buckets={buckets}
            activeHour={hour}
            onSelectHour={(next) => {
              setHour((current) => (current === next ? null : next));
              setView("bank");
            }}
          />
        ) : null}

        {view === "bank" ? (
        <section id="bank" className="scroll-mt-16 rounded-2xl bg-canvas p-4 shadow-sm">
          <div className="mb-3 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div className="relative max-w-md flex-1">
              <Icon name="search" className="pointer-events-none absolute left-3 top-2 text-[18px] text-faint" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="h-8 w-full rounded-lg bg-surface pl-9 pr-3 text-[12px] text-ink outline-none ring-primary-container focus:ring-1"
                placeholder="Search flight, aircraft, crew, destination"
                aria-label="Search the departure bank"
              />
            </div>
            <div className="flex gap-1.5 overflow-x-auto">
              {FILTERS.map((item) => {
                const count = item.id === "all" ? schedule.flights.length : counts[item.id] ?? 0;
                const active = filter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilter(item.id)}
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold ${active ? "bg-command text-on-command" : item.id === "P4" ? "bg-caution-tint text-caution-ink" : "bg-surface-raised text-muted"}`}
                  >
                    {item.label} ({count})
                  </button>
                );
              })}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="bg-surface text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <th className="rounded-l-lg px-3 py-2.5">Flight and route</th>
                  <th className="px-3 py-2.5">Depart</th>
                  <th className="px-3 py-2.5">Aircraft</th>
                  <th className="px-3 py-2.5">Booked</th>
                  <th className="px-3 py-2.5">Crew</th>
                  <th className="px-3 py-2.5">Next</th>
                  <th className="px-3 py-2.5">Priority</th>
                  <th className="rounded-r-lg px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-3 py-6 text-[13px] text-muted">No departures match this filter.</td>
                  </tr>
                ) : visible.map((flight) => {
                  const current = selected?.aircraftId === flight.aircraftId;
                  return (
                    <tr key={flight.number} className={current ? "bg-primary-tint/40" : "hover:bg-primary-tint/30"}>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <Icon name="flight_takeoff" className="text-[18px] text-primary" />
                          <div>
                            <div className="font-semibold text-ink">{flight.aircraftId}</div>
                            <div className="font-mono text-[12px] text-muted">MCI → {flight.destinationCode}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-ink">{flight.departDisplay}</td>
                      <td className="px-3 py-2.5">
                        <div className="text-ink">{flight.aircraftType}</div>
                        <div className="font-mono text-[12px] text-muted">Row {flight.number}</div>
                      </td>
                      <td className="px-3 py-2.5 font-mono">{flight.passengers}</td>
                      <td className="px-3 py-2.5 font-mono">{flight.crew}</td>
                      <td className="px-3 py-2.5 font-mono text-[12px]">{flight.nextCode}</td>
                      <td className="px-3 py-2.5"><PriorityPill priority={flight.priority} /></td>
                      <td className="px-3 py-2.5 text-right">
                        <button type="button" aria-haspopup="dialog" onClick={() => inspect(flight.aircraftId)} className="text-[12px] font-semibold text-primary">Inspect</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3 text-[12px] text-muted">
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-primary" />
              Showing {visible.length} of {schedule.flights.length} departures
              {hour !== null ? ` · ${clockFace(hour)}` : ""}
            </span>
            {hour !== null ? <button type="button" onClick={() => setHour(null)} className="font-semibold text-primary">Clear hour</button> : null}
          </div>
        </section>
        ) : null}
      </div>
    </ConsoleShell>
  );
}

function FlightCard({
  flight,
  selected,
  onSelect,
}: {
  flight: ScheduleFlight;
  selected: boolean;
  onSelect: () => void;
}) {
  const bar = flight.priority === "P1" ? "bg-primary" : flight.priority === "P4" ? "bg-action" : flight.priority === "P2" ? "bg-primary-container" : "bg-faint";
  return (
    <button type="button" onClick={onSelect} className={`relative overflow-hidden rounded-2xl bg-canvas p-4 text-left shadow-sm ${selected ? "shadow-md ring-2 ring-primary/70" : "hover:shadow-md"}`}>
      <span className={`absolute left-0 right-0 top-0 h-1 ${bar}`} />
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 min-w-10 items-center justify-center rounded-lg bg-surface-raised px-2 font-mono text-[15px] font-semibold text-ink">{flight.aircraftId}</span>
          <div>
            <div className="text-[14px] font-semibold text-ink">MCI → {flight.destinationCode}</div>
            <div className="font-mono text-[12px] text-muted">{flight.aircraftType}</div>
          </div>
        </div>
        <PriorityPill priority={flight.priority} />
      </div>
      <p className="mt-3 font-mono text-[12px] text-muted">
        {flight.departDisplay} · {flight.passengers} booked · crew {flight.crew} · next {flight.nextCode}
      </p>
      <div className="mt-3 flex items-center justify-between border-t border-hairline pt-2 text-[12px]">
        <span className="font-mono text-ink">Row {flight.number}</span>
        <span className="font-semibold text-primary">Inspect</span>
      </div>
    </button>
  );
}

function PriorityPill({ priority }: { priority: string | null }) {
  const tone = priority === "P1" ? "bg-primary-tint text-primary" : priority === "P4" ? "bg-caution-tint text-caution-ink" : "bg-surface-raised text-muted";
  const label = priority ? `${priority} · ${priorityName(priority)}` : "No priority";
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone}`}>{label}</span>;
}

function FlightInspector({ flight }: { flight: ScheduleFlight }) {
  return (
    <div className="flex flex-col gap-3 text-[13px]">
      <div className="rounded-[16px] bg-command p-3 text-on-command">
        <span className="font-mono font-bold">{flight.aircraftId}</span>
        <p className="mt-1 text-[12px] text-on-command/75">MCI → {flight.destinationRaw}. Depart {flight.departDisplay}. Next {flight.nextRaw}.</p>
      </div>
      <dl className="space-y-2 rounded-[14px] bg-surface p-3 text-[12px]">
        <div className="flex justify-between gap-3"><dt className="text-muted">Type</dt><dd className="text-right font-mono text-ink">{flight.aircraftType}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-muted">Booked</dt><dd className="font-mono text-ink">{flight.passengers}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-muted">Crew</dt><dd className="font-mono text-ink">{flight.crew}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-muted">Priority</dt><dd className="text-right text-ink">{flight.priority ? `${flight.priority} · ${priorityName(flight.priority)}` : "None"}</dd></div>
      </dl>
      <p className="text-[12px] text-muted">This row is planning context from the daily bank. It is not a ramp status.</p>
    </div>
  );
}

function clockFace(hour: number): string {
  const meridiem = hour >= 12 ? "PM" : "AM";
  const face = hour % 12 === 0 ? 12 : hour % 12;
  return `${face} ${meridiem}`;
}

function countPriorities(flights: ScheduleFlight[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const flight of flights) {
    const key = flight.priority ?? "none";
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

