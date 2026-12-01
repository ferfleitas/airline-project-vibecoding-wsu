import Link from "next/link";
import { redirect } from "next/navigation";
import { ActivityList } from "@/components/activity-list";
import { AircraftPanel } from "@/components/aircraft-panel";
import { AppsTable } from "@/components/apps-table";
import { DecisionList } from "@/components/decision-list";
import { Icon, type IconName } from "@/components/icons";
import { ProblemsTable } from "@/components/problems-table";
import { SuggestionsTable } from "@/components/suggestions-table";
import { AgentStatusBadge, Flash, type PageQuery } from "@/components/ui";
import { DEPARTMENTS, departmentName, getAgent } from "@/lib/engine/catalog";
import { requireUser } from "@/lib/server/auth";
import { loadModel, notificationsFor } from "@/lib/server/model";
import { canSee, isAdmin, suggestionActions } from "@/lib/server/permissions";

type Tone = "critical" | "caution" | "success";
const TONE_TEXT: Record<Tone, string> = { critical: "text-critical-ink", caution: "text-caution-ink", success: "text-success" };

function Tile({ href, icon, label, value, detail, tone }: { href: string; icon: IconName; label: string; value: React.ReactNode; detail: string; tone: Tone }) {
  return (
    <Link href={href} className="card flex flex-col gap-1 p-5 transition hover:bg-surface-raised active:scale-[0.98]">
      <span className="flex items-center gap-2 text-caption font-semibold text-muted">
        <Icon name={icon} /> {label}
      </span>
      <span className={`font-display text-headline-lg font-semibold tracking-tight ${TONE_TEXT[tone]}`}>{value}</span>
      <span className="text-caption text-muted">{detail}</span>
      <span className="mt-2 text-caption font-medium text-primary">Open</span>
    </Link>
  );
}

export default async function DashboardPage({ searchParams }: { searchParams: PageQuery }) {
  const user = await requireUser();
  if (isAdmin(user)) redirect("/admin");
  const query = await searchParams;
  const model = loadModel();
  const agent = getAgent(DEPARTMENTS.find((d) => d.id === user.departmentId)!.agentId);
  const decisions = model.decisions.filter((d) => canSee(user, d.visibleTo));
  const mine = decisions.filter((d) => d.pending && !d.escalation && d.approver === user.departmentId);
  const watching = decisions.filter((d) => d.pending && !mine.includes(d));
  const issues = model.issues.filter((i) => canSee(user, i.visibleTo) && !i.resolved);
  const unread = notificationsFor(model, user).filter((n) => !n.read).length;
  const status = model.states[agent.id].status;
  const actions = suggestionActions(user, model.permissions);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <Flash query={query} />

      <header>
        <div className="eyebrow">
          {departmentName(user.departmentId)} · {model.scenario.clock}
        </div>
        <h1 className="h1 mt-1">MCI ground stop</h1>
        <p className="mt-2 max-w-2xl text-ui text-muted">{model.scenario.summary}</p>
      </header>

      <section aria-labelledby="needs-you">
        <h2 id="needs-you" className="h2">
          Needs your department
        </h2>
        <p className="mt-1 text-ui text-muted">
          {actions ? `Suggestions your department can ${actions}.` : "Suggestions waiting for your department. Your account can read them but not decide."}
        </p>
        <div className="mt-4">
          <DecisionList decisions={mine} empty="Nothing is waiting for your department." />
        </div>
      </section>

      {user.departmentId === "maintenance" ? <AircraftPanel model={model} user={user} back="/dashboard" /> : null}

      <section aria-labelledby="glance">
        <h2 id="glance" className="h2">
          At a glance
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Tile
            href="/status"
            icon="agents"
            label={agent.name}
            value={<AgentStatusBadge value={status} />}
            detail={model.states[agent.id].reasons[0] ?? "Working as expected"}
            tone={status === "online" ? "success" : status === "degraded" ? "caution" : "critical"}
          />
          <Tile href="/alerts" icon="bell" label="Alerts" value={unread ? `${unread} to answer` : "All answered"} detail={!unread ? "You are up to date" : user.level === "viewer" ? "Marking them read does not answer them" : "Acknowledge to show someone is handling it"} tone={unread ? "caution" : "success"} />
          <Tile href="/alerts" icon="alert" label="Problems" value={issues.length ? `${issues.length} open` : "None open"} detail="Visible to your department" tone={issues.length ? "critical" : "success"} />
        </div>
      </section>

      <section aria-labelledby="more" className="space-y-3">
        <h2 id="more" className="h2">
          More detail
        </h2>
        {issues.length ? (
          <details className="card p-0">
            <summary className="cursor-pointer px-5 py-4 text-title text-ink">Open problems ({issues.length})</summary>
            <div className="px-5 pb-5">
              <ProblemsTable issues={issues} />
            </div>
          </details>
        ) : null}
        {watching.length ? (
          <details className="card p-0">
            <summary className="cursor-pointer px-5 py-4 text-title text-ink">Other suggestions we follow ({watching.length})</summary>
            <div className="px-5 pb-5">
              <SuggestionsTable decisions={watching} />
            </div>
          </details>
        ) : null}
        <details className="card p-0">
          <summary className="cursor-pointer px-5 py-4 text-title text-ink">Connected apps</summary>
          <div className="px-5 pb-5">
            <AppsTable apps={agent.apps} model={model} user={user} back="/dashboard" />
          </div>
        </details>
        <details className="card p-0">
          <summary className="cursor-pointer px-5 py-4 text-title text-ink">{user.departmentId === "weather" ? "Published events" : "Agent activity"}</summary>
          <div className="px-5 pb-5">
            <ActivityList items={model.scenario.activity.filter((a) => canSee(user, a.visibleTo))} />
          </div>
        </details>
      </section>
    </div>
  );
}
