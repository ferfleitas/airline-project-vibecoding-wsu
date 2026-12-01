import Link from "next/link";
import { redirect } from "next/navigation";
import { ActivityList } from "@/components/activity-list";
import { AircraftPanel } from "@/components/aircraft-panel";
import { DecisionList } from "@/components/decision-list";
import { ProblemsTable } from "@/components/problems-table";
import { SidePanel } from "@/components/side-panel";
import { AgentStatusBadge, Flash, LevelBadge, StatusBadge, type PageQuery } from "@/components/ui";
import { DEPARTMENTS, departmentName, getAgent } from "@/lib/engine/catalog";
import { requireUser } from "@/lib/server/auth";
import { missionFor } from "@/lib/server/missions";
import { loadModel, notificationsFor } from "@/lib/server/model";
import { canSee, isAdmin, suggestionActions } from "@/lib/server/permissions";

const SHOWN = 3;

export default async function DashboardPage({ searchParams }: { searchParams: PageQuery }) {
  const user = await requireUser();
  if (isAdmin(user)) redirect("/admin");
  const query = await searchParams;
  const model = loadModel();
  const agent = getAgent(DEPARTMENTS.find((d) => d.id === user.departmentId)!.agentId);
  const mission = missionFor(user.departmentId, model);
  const decisions = model.decisions.filter((d) => canSee(user, d.visibleTo));
  const mine = decisions.filter((d) => d.pending && !d.escalation && d.approver === user.departmentId);
  const following = decisions.filter((d) => d.pending && !mine.includes(d));
  const issues = model.issues.filter((i) => canSee(user, i.visibleTo) && !i.resolved);
  const unread = notificationsFor(model, user).filter((n) => !n.read);
  const activity = model.scenario.activity.filter((a) => canSee(user, a.visibleTo));
  const state = model.states[agent.id];
  const actions = suggestionActions(user, model.permissions);

  return (
    <div className="space-y-6">
      <Flash query={query} />

      <header>
        <div className="eyebrow">
          {departmentName(user.departmentId)} · {model.scenario.clock}
        </div>
        <h1 className="h1 mt-1">{mission.question}</h1>
      </header>

      <dl className="card grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {mission.figures.map((f) => (
          <div key={f.label}>
            <dt className="text-caption text-muted">{f.label}</dt>
            <dd className={`mt-1 text-headline-md font-semibold ${f.value === "Unknown" || f.value === "Not estimated" ? "text-muted" : "text-ink"}`}>{f.value}</dd>
            {f.note ? <dd className="mt-1 text-caption text-muted">{f.note}</dd> : null}
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <section aria-labelledby="needs-you" className="space-y-3">
            <div>
              <h2 id="needs-you" className="h2">
                Needs your decision ({mine.length})
              </h2>
              <p className="mt-1 text-caption text-muted">
                {mission.note ?? (actions ? `Suggestions your department can ${actions}.` : "Suggestions waiting for your department. Your account can read them but not decide.")}
              </p>
            </div>
            <DecisionList decisions={mine} empty="Nothing is waiting for your department." />
          </section>

          {user.departmentId === "maintenance" ? <AircraftPanel model={model} user={user} back="/dashboard" /> : null}

          {issues.length ? (
            <details className="card p-0">
              <summary className="cursor-pointer px-5 py-4 text-title text-ink">Open problems ({issues.length})</summary>
              <div className="px-5 pb-5">
                <ProblemsTable issues={issues} />
              </div>
            </details>
          ) : null}
          <details className="card p-0">
            <summary className="cursor-pointer px-5 py-4 text-title text-ink">
              {user.departmentId === "weather" ? "Published events" : "Agent activity"} ({activity.length})
            </summary>
            <div className="px-5 pb-5">
              <ActivityList items={activity} />
            </div>
          </details>
        </div>

        <aside className="space-y-4">
          <SidePanel title="My agent" action={<Link href="/status" className="text-caption font-medium text-primary">Details</Link>}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-ui font-medium text-ink">{agent.name}</span>
              <AgentStatusBadge value={state.status} />
            </div>
            {state.reasons.length ? <p className="mt-2 text-caption text-muted">{state.reasons.join(" ")}</p> : null}
          </SidePanel>

          <SidePanel title={`Alerts to answer (${unread.length})`} action={<Link href="/alerts" className="text-caption font-medium text-primary">All alerts</Link>}>
            {unread.length ? (
              <ul className="space-y-3">
                {unread.slice(0, SHOWN).map((n) => (
                  <li key={n.id}>
                    <LevelBadge priority={n.priority} />
                    <Link href={n.link} className="mt-1 block text-caption font-medium text-ink hover:text-primary">
                      {n.title}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-caption text-muted">You are up to date.</p>
            )}
            {user.level === "viewer" && unread.length ? <p className="mt-3 text-caption text-muted">Marking them read does not answer them.</p> : null}
          </SidePanel>

          {following.length ? (
            <SidePanel title={`Following (${following.length})`} action={<Link href="/suggestions" className="text-caption font-medium text-primary">All</Link>}>
              <ul className="space-y-3">
                {following.slice(0, SHOWN).map((d) => (
                  <li key={d.id}>
                    <Link href={`/suggestions/${d.id}`} className="block text-caption font-medium text-ink hover:text-primary">
                      {d.title}
                    </Link>
                    <span className="mt-1 flex flex-wrap items-center gap-2 text-caption text-muted">
                      <StatusBadge value={d.status} />
                      {d.escalation ? "Administrator" : departmentName(d.approver)} decides
                    </span>
                  </li>
                ))}
              </ul>
            </SidePanel>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
