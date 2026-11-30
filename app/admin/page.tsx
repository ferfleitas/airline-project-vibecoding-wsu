import Link from "next/link";
import { resetScenario } from "../actions/suggestions";
import { ConflictsTable } from "@/components/conflicts-table";
import { Icon, type IconName } from "@/components/icons";
import { Empty, Flash, Stat, Tag, type PageQuery } from "@/components/ui";
import { AGENTS, agentName } from "@/lib/engine/catalog";
import { flightBoard } from "@/lib/engine/flights";
import { requireAdmin } from "@/lib/server/auth";
import { loadModel, notificationsFor } from "@/lib/server/model";

function Tile({ href, icon, label, value, detail, tone }: { href: string; icon: IconName; label: string; value: string; detail: string; tone?: "critical" | "caution" | "success" }) {
  return (
    <Link href={href} className="card group flex flex-col gap-1 p-5 transition hover:bg-surface-raised active:scale-[0.98]">
      <span className="flex items-center gap-2 text-caption font-semibold text-muted">
        <Icon name={icon} /> {label}
      </span>
      <span className={`font-display text-headline-lg font-semibold tracking-tight ${tone === "critical" ? "text-critical-ink" : tone === "caution" ? "text-caution-ink" : tone === "success" ? "text-success" : "text-ink"}`}>{value}</span>
      <span className="text-caption text-muted">{detail}</span>
      <span className="mt-2 text-caption font-medium text-primary">Open</span>
    </Link>
  );
}

export default async function AdminPage({ searchParams }: { searchParams: PageQuery }) {
  const user = await requireAdmin();
  const query = await searchParams;
  const model = loadModel();
  const needsYou = model.decisions.filter((d) => d.pending && (d.approver === "coo" || d.escalation || d.status === "needs_review"));
  const overdue = notificationsFor(model, user).filter((n) => n.overdue).length;
  const blocked = model.aircraft.filter((a) => a.blocked).length;
  const flights = flightBoard(new Set(model.aircraft.filter((a) => a.blocked).map((a) => a.aircraftId)));
  const count = (s: string) => flights.filter((f) => f.status === s).length;
  const offline = AGENTS.filter((a) => model.states[a.id].status !== "online");

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <Flash query={query} />

      <header>
        <div className="eyebrow">Control center · {model.scenario.clock}</div>
        <h1 className="h1 mt-1">MCI ground stop</h1>
        <p className="mt-2 max-w-2xl text-ui text-muted">{model.scenario.summary}</p>
      </header>

      {overdue ? (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-control bg-critical-tint px-4 py-3 text-ui text-critical-ink">
          <span className="flex items-center gap-2 font-semibold">
            <Icon name="clock" /> {overdue} alert{overdue === 1 ? " has" : "s have"} not been answered in time.
          </span>
          <Link href="/alerts" className="font-semibold underline">
            See alerts
          </Link>
        </div>
      ) : null}

      <section aria-labelledby="needs-you">
        <h2 id="needs-you" className="h2">
          Needs you now
        </h2>
        <p className="mt-1 text-ui text-muted">Decisions only you can make: escalated by a department, owned by the COO, or needing a second look.</p>
        {needsYou.length === 0 ? (
          <div className="mt-4">
            <Empty>Nothing needs you right now.</Empty>
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {needsYou.map((d) => {
              const pick = d.options.find((o) => o.id === d.recommendedOptionId);
              return (
                <li key={d.id} className="card flex flex-wrap items-center justify-between gap-4 p-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-title text-ink">{d.title}</span>
                      {d.status === "needs_review" ? <Tag tone="critical">Look again</Tag> : d.escalation ? <Tag tone="primary">Escalated</Tag> : null}
                    </div>
                    <p className="mt-1 text-caption text-muted">{d.subject}</p>
                    <p className="mt-2 text-ui text-body">
                      {agentName(d.agentId)} suggests: <span className="font-semibold text-ink">{pick?.label ?? "no recommendation yet"}</span>
                    </p>
                    {d.deadline ? <p className="mt-1 text-caption font-semibold text-caution-ink">{d.deadline}</p> : null}
                  </div>
                  <Link href={`/suggestions/${d.id}`} className="btn-primary">
                    Review
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <Link href="/suggestions" className="mt-3 inline-block text-ui font-medium text-primary">
          All {model.decisions.filter((d) => d.pending).length} open approvals
        </Link>
      </section>

      <section aria-labelledby="glance">
        <h2 id="glance" className="h2">
          At a glance
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Tile href="/admin/flights" icon="plane" label="Flights" value={`${count("airborne") + count("decision")} in the air`} detail={`${count("held")} held by the ground stop · ${count("arrived")} already landed`} tone={count("decision") ? "caution" : undefined} />
          <Tile href="/admin/flights#aircraft" icon="wrench" label="Aircraft" value={`${blocked} blocked`} detail="Cannot depart until maintenance clears them" tone={blocked ? "critical" : "success"} />
          <Tile
            href="/admin/agents"
            icon="agents"
            label="Agents"
            value={offline.length ? `${AGENTS.length - offline.length} of ${AGENTS.length} working` : "All working"}
            detail={offline.length ? `Not online: ${offline.map((a) => agentName(a.id)).join(", ")}` : "Every agent is connected"}
            tone={offline.length ? "caution" : "success"}
          />
        </div>
      </section>

      <section aria-labelledby="more" className="space-y-3">
        <h2 id="more" className="h2">
          More detail
        </h2>
        <details className="card p-0">
          <summary className="cursor-pointer px-5 py-4 text-title text-ink">Network numbers</summary>
          <dl className="grid grid-cols-2 gap-3 px-5 pb-5 md:grid-cols-4">
            {model.scenario.indicators.map((i) => (
              <div key={i.label} className="panel-tint">
                <dt className="text-caption text-muted">{i.label}</dt>
                <dd className="mt-1 text-ui font-semibold text-ink">{i.value}</dd>
              </div>
            ))}
          </dl>
        </details>
        <details className="card p-0">
          <summary className="cursor-pointer px-5 py-4 text-title text-ink">Flight A31: sources that disagree</summary>
          <div className="px-5 pb-5">
            <ConflictsTable conflicts={model.scenario.conflicts} />
          </div>
        </details>
        <details className="card p-0">
          <summary className="cursor-pointer px-5 py-4 text-title text-ink">Demo tools</summary>
          <form action={resetScenario} className="px-5 pb-5">
            <input type="hidden" name="back" value="/admin" />
            <button type="submit" className="btn-danger">
              Restart scenario
            </button>
            <p className="mt-3 text-caption text-muted">Clears decisions, releases, aircraft clearances and acknowledgments. Settings, users and the audit log are kept.</p>
          </form>
        </details>
      </section>
    </div>
  );
}
