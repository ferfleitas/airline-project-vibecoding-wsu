import Link from "next/link";
import { redirect } from "next/navigation";
import { ActivityList } from "@/components/activity-list";
import { AircraftPanel } from "@/components/aircraft-panel";
import { AppsTable } from "@/components/apps-table";
import { Inspector } from "@/components/inspector";
import { ProblemsTable } from "@/components/problems-table";
import { SuggestionsTable } from "@/components/suggestions-table";
import { AgentStatusBadge, Empty, Flash, Hero, Panel, Stat, type PageQuery } from "@/components/ui";
import { DEPARTMENTS, departmentName, getAgent } from "@/lib/engine/catalog";
import { requireUser } from "@/lib/server/auth";
import { loadModel, notificationsFor } from "@/lib/server/model";
import { canSee, isAdmin } from "@/lib/server/permissions";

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

  return (
    <>
      <Flash query={query} />
      <Hero eyebrow={departmentName(user.departmentId)} title={model.scenario.title} description={model.scenario.summary} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="My agent" icon="agents" value={<AgentStatusBadge value={model.states[agent.id].status} />} hint={agent.name} />
        <Stat label="Approvals for us" icon="inbox" value={mine.length} tone={mine.length ? "caution" : "success"} hint="Waiting for your department" />
        <Stat label="Open problems" icon="alert" value={issues.length} tone={issues.length ? "critical" : "success"} hint="Visible to your department" />
        <Stat label="Unacknowledged alerts" icon="bell" value={unread} tone={unread ? "caution" : "success"} hint={unread ? "Acknowledge to show it is handled" : "You are up to date"} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
      <Panel title="Suggestions waiting for us">
        {mine.length ? <SuggestionsTable decisions={mine} /> : <Empty>Nothing is waiting for your department.</Empty>}
      </Panel>

      {user.departmentId === "maintenance" ? <AircraftPanel model={model} user={user} back="/dashboard" /> : null}

      <Panel
        title={`${agent.name}: connected apps`}
        action={
          <Link href="/status" className="btn-ghost h-8 px-3">
            Agent details
          </Link>
        }
      >
        <AppsTable apps={agent.apps} model={model} user={user} back="/dashboard" />
      </Panel>

      <Panel title="Open problems">
        <ProblemsTable issues={issues} />
      </Panel>

      {watching.length ? (
        <Panel title="Other suggestions we follow">
          <SuggestionsTable decisions={watching} />
        </Panel>
      ) : null}

      <Panel title={user.departmentId === "weather" ? "Published events" : "Agent activity"}>
        <ActivityList items={model.scenario.activity.filter((a) => canSee(user, a.visibleTo))} />
      </Panel>
        </div>
        <Inspector model={model} user={user} />
      </div>
    </>
  );
}
