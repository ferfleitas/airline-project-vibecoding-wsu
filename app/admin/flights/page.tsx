import Link from "next/link";
import { AircraftPanel } from "@/components/aircraft-panel";
import { Empty, Flash, Hero, Panel, Tag, type Tone } from "@/components/ui";
import { recoveryLabel } from "@/lib/engine/alerts";
import { FLIGHT_STATUS_LABEL, flightBoard, type FlightStatus } from "@/lib/engine/flights";
import { requireAdmin } from "@/lib/server/auth";
import { loadModel } from "@/lib/server/model";

const TONE: Record<FlightStatus, Tone> = { arrived: "neutral", airborne: "primary", held: "caution", blocked: "critical", decision: "critical", scheduled: "neutral" };
const ORDER: FlightStatus[] = ["decision", "airborne", "held", "blocked", "arrived", "scheduled"];

export default async function FlightsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; msg?: string; error?: string }> }) {
  const user = await requireAdmin();
  const query = await searchParams;
  const model = loadModel();
  const all = flightBoard(new Set(model.aircraft.filter((a) => a.blocked).map((a) => a.aircraftId)));
  const status = ORDER.find((s) => s === query.status);
  const q = (query.q ?? "").trim().toLowerCase();
  // "Maintenance block" also lists aircraft whose flight has already left: their next departure is blocked.
  const inState = (f: (typeof all)[number], s: FlightStatus) => (s === "blocked" ? f.maintenanceBlocked : f.status === s);
  const rows = all
    .filter((f) => !status || inState(f, status))
    .filter((f) => !q || `${f.number} ${f.aircraftId} ${f.destination} ${f.crew}`.toLowerCase().includes(q));
  const counts = Object.fromEntries(ORDER.map((s) => [s, all.filter((f) => inState(f, s)).length])) as Record<FlightStatus, number>;
  const href = (s?: FlightStatus) => `/admin/flights?${new URLSearchParams({ ...(s ? { status: s } : {}), ...(q ? { q } : {}) })}`;

  return (
    <>
      <Flash query={query} />
      <Hero eyebrow="Operations" title="Flight board" description={`Every flight in today's schedule as it stood at ${model.scenario.clock}, when the ground stop began. Arrival times are estimates: the source data has departures only.`} />

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by state">
        <Link href={href()} aria-current={!status ? "page" : undefined} className={!status ? "btn-primary h-8 px-3" : "btn-secondary h-8 px-3"}>
          All {all.length}
        </Link>
        {ORDER.map((s) => (
          <Link key={s} href={href(s)} aria-current={status === s ? "page" : undefined} className={status === s ? "btn-primary h-8 px-3" : "btn-secondary h-8 px-3"}>
            {s === "blocked" ? "Maintenance block" : FLIGHT_STATUS_LABEL[s]} {counts[s]}
          </Link>
        ))}
      </div>

      <Panel
        title={`${rows.length} flight${rows.length === 1 ? "" : "s"}`}
        action={
          <form className="flex items-center gap-2">
            {status ? <input type="hidden" name="status" value={status} /> : null}
            <input name="q" defaultValue={q} placeholder="Search flight, aircraft, city, crew" aria-label="Search flights" className="field h-8 w-64 rounded-pill py-0" />
            <button type="submit" className="btn-secondary h-8 px-3">
              Search
            </button>
          </form>
        }
      >
        {rows.length === 0 ? (
          <Empty icon="search">No flights match.</Empty>
        ) : (
          <div className="relative overflow-x-auto">
            <table className="data-table min-w-[820px]">
              <thead>
                <tr>
                  <th>Flight</th>
                  <th>To</th>
                  <th>Departs</th>
                  <th>Arrives (est.)</th>
                  <th>Passengers</th>
                  <th>Crew</th>
                  <th>Importance</th>
                  <th>State</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((f) => (
                  <tr key={f.number}>
                    <td>
                      <div className="text-ui font-semibold text-ink">#{f.number}</div>
                      <div className="text-caption text-muted">
                        {f.aircraftId} · {f.aircraftType}
                      </div>
                    </td>
                    <td>{f.destination}</td>
                    <td>{f.departLabel}</td>
                    <td>{f.arriveLabel}</td>
                    <td>{f.passengers}</td>
                    <td>{f.crew}</td>
                    <td>{recoveryLabel(f.priority) || "—"}</td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        <Tag tone={TONE[f.status]}>{FLIGHT_STATUS_LABEL[f.status]}</Tag>
                        {f.maintenanceBlocked && f.status !== "blocked" ? <Tag tone="critical">Next departure blocked</Tag> : null}
                      </div>
                      <div className="mt-1 max-w-xs text-caption text-muted">{f.note}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <AircraftPanel model={model} user={user} back="/admin/flights" />
    </>
  );
}
