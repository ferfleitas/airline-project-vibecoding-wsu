import Link from "next/link";
import { resetScenario } from "../actions/suggestions";
import { ConfirmButton } from "@/components/confirm-button";
import { Countdown } from "@/components/countdown";
import { DecisionList } from "@/components/decision-list";
import { Icon } from "@/components/icons";
import { SidePanel } from "@/components/side-panel";
import { AgentStatusBadge, Flash, LevelBadge, type PageQuery } from "@/components/ui";
import { DEPARTMENTS } from "@/lib/engine/catalog";
import { dashboardValue } from "@/lib/engine/context";
import { flightBoard, type FlightStatus } from "@/lib/engine/flights";
import { requireAdmin } from "@/lib/server/auth";
import { loadModel, notificationsFor } from "@/lib/server/model";

const SHOWN_ALERTS = 4;

export default async function AdminPage({ searchParams }: { searchParams: PageQuery }) {
  const user = await requireAdmin();
  const query = await searchParams;
  const model = loadModel();
  const needsYou = model.decisions.filter((d) => d.pending && (d.approver === "coo" || d.escalation || d.status === "needs_review"));
  const pending = model.decisions.filter((d) => d.pending);
  const notifications = notificationsFor(model, user);
  const overdue = notifications.filter((n) => n.overdue).length;
  // Problems only: decisions already have their own list above.
  const urgent = notifications.filter((n) => !n.read && (n.priority === "P0" || n.priority === "P1") && !n.id.startsWith("decision:"));
  const deadline = pending.find((d) => d.deadlineMinutes !== null);
  const blocked = model.aircraft.filter((a) => a.blocked).length;
  const flights = flightBoard(new Set(model.aircraft.filter((a) => a.blocked).map((a) => a.aircraftId)));
  const count = (s: FlightStatus) => flights.filter((f) => f.status === s).length;
  const number = (label: string) => dashboardValue(label).toLocaleString("en-US");
  const network = [
    ["Booked passengers", number("Total booked passengers")],
    ["Connecting", number("Connecting passengers")],
    ["Without later capacity", number("Passengers not covered by later capacity")],
    ["Hotel rooms available / needed", `${number("Hotel rooms currently available")} / ${number("Estimated hotel rooms required")}`],
    ["Flights in the air", String(count("airborne") + count("decision"))],
    ["Held by the ground stop", String(count("held"))],
    ["Aircraft blocked", String(blocked)],
  ];

  return (
    <div className="space-y-6">
      <Flash query={query} />

      <header>
        <div className="eyebrow">Overview · {model.scenario.clock}</div>
        <h1 className="h1 mt-1">MCI ground stop</h1>
        <p className="mt-2 max-w-2xl text-ui text-muted">{model.scenario.summary} Agents recommend. People decide.</p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <section aria-labelledby="needs-you" className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="needs-you" className="h2">
                Needs your decision ({needsYou.length})
              </h2>
              <Link href="/suggestions" className="text-ui font-medium text-primary">
                All {pending.length} open decisions
              </Link>
            </div>
            <DecisionList decisions={needsYou} empty="Nothing needs you right now." />
          </section>

          <section aria-labelledby="urgent" className="card p-0">
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-4">
              <h2 id="urgent" className="text-title text-ink">
                Urgent problems
              </h2>
              <Link href="/alerts" className="text-ui font-medium text-primary">
                All {notifications.length} alerts
              </Link>
            </div>
            {overdue ? (
              <p className="mx-5 mt-3 flex items-center gap-2 text-caption font-semibold text-critical-ink">
                <Icon name="clock" /> {overdue} alert{overdue === 1 ? " has" : "s have"} not been answered in time.
              </p>
            ) : null}
            {urgent.length ? (
              <ul className="mt-2 divide-y divide-hairline px-5 pb-2">
                {urgent.slice(0, SHOWN_ALERTS).map((n) => (
                  <li key={n.id} className="flex flex-wrap items-center gap-3 py-3">
                    <LevelBadge priority={n.priority} />
                    <Link href={n.link} className="min-w-0 flex-1 basis-60 text-ui text-ink hover:text-primary">
                      {n.title}
                    </Link>
                  </li>
                ))}
                {urgent.length > SHOWN_ALERTS ? <li className="py-3 text-caption text-muted">And {urgent.length - SHOWN_ALERTS} more in Alerts.</li> : null}
              </ul>
            ) : (
              <p className="px-5 py-4 text-ui text-muted">No urgent problem is waiting for an answer.</p>
            )}
          </section>

          <details className="card p-0">
            <summary className="cursor-pointer px-5 py-4 text-title text-ink">Demo tools</summary>
            <form action={resetScenario} className="px-5 pb-5">
              <input type="hidden" name="back" value="/admin" />
              <ConfirmButton
                label="Restart scenario"
                question="Restart the scenario?"
                detail="The clock goes back to Wednesday 12:20 and every decision, release, aircraft clearance and acknowledgment is cleared. Settings, users and the audit log are kept."
                className="btn-quiet-danger"
              />
              <p className="mt-3 text-caption text-muted">Use this before a demo.</p>
            </form>
          </details>
        </div>

        <aside className="space-y-4">
          {deadline ? (
            <SidePanel title="Next deadline">
              <Countdown startedAt={model.startedAt} minutes={deadline.deadlineMinutes!} />
              <Link href={`/suggestions/${deadline.id}`} className="mt-1 block text-ui font-medium text-primary">
                {deadline.title}
              </Link>
            </SidePanel>
          ) : null}
          <SidePanel title="Network now" action={<Link href="/admin/flights" className="text-caption font-medium text-primary">Flights</Link>}>
            <dl className="divide-y divide-hairline">
              {network.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3 py-2 text-caption">
                  <dt className="text-muted">{label}</dt>
                  <dd className="font-semibold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </SidePanel>
          <SidePanel title="Departments" action={<Link href="/admin/agents" className="text-caption font-medium text-primary">Details</Link>}>
            <ul className="divide-y divide-hairline">
              {DEPARTMENTS.map((d) => {
                const status = model.states[d.agentId].status;
                const open = pending.filter((x) => (x.escalation ? "coo" : x.approver) === d.id).length;
                return (
                  <li key={d.id}>
                    <Link href={`/admin/agents/${d.agentId}`} className="flex items-center justify-between gap-2 py-2 text-caption hover:text-primary">
                      <span className="font-medium text-ink">{d.name}</span>
                      <span className="flex items-center gap-2">
                        {status !== "online" ? <AgentStatusBadge value={status} /> : null}
                        <span className="text-muted">{open ? `${open} open` : "None open"}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </SidePanel>
        </aside>
      </div>
    </div>
  );
}
