import { ActivityList } from "@/components/activity-list";
import { AgentSummary } from "@/components/agent-summary";
import { AppsTable } from "@/components/apps-table";
import { Flash, Hero, Panel, type PageQuery } from "@/components/ui";
import { AGENTS } from "@/lib/engine/catalog";
import { requireUser } from "@/lib/server/auth";
import { loadModel } from "@/lib/server/model";
import { canViewAgent } from "@/lib/server/permissions";

export default async function StatusPage({ searchParams }: { searchParams: PageQuery }) {
  const user = await requireUser();
  const query = await searchParams;
  const model = loadModel();
  const agents = AGENTS.filter((a) => canViewAgent(user, a.id));

  return (
    <>
      <Flash query={query} />
      <Hero eyebrow="Status" title="Agents and apps" description="The agents and connections assigned to you. Connections are simulated." />
      {agents.map((agent) => (
        <div key={agent.id} className="space-y-6">
          <AgentSummary agent={agent} model={model} user={user} />
          <Panel title={`Apps connected to ${agent.name}`}>
            <AppsTable apps={agent.apps} model={model} user={user} back="/status" />
          </Panel>
          <Panel title="Recent activity">
            <ActivityList items={model.scenario.activity.filter((a) => a.agentId === agent.id)} />
          </Panel>
        </div>
      ))}
    </>
  );
}
