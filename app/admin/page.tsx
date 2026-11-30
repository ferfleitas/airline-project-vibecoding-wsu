import { resetScenario } from "../actions/suggestions";
import { AircraftPanel } from "@/components/aircraft-panel";
import { ConflictsTable } from "@/components/conflicts-table";
import { Inspector } from "@/components/inspector";
import { HubMap } from "@/components/hub-map";
import { SuggestionsTable } from "@/components/suggestions-table";
import { Empty, Flash, Hero, Panel, Stat, type PageQuery } from "@/components/ui";
import { AGENTS } from "@/lib/engine/catalog";
import { requireAdmin } from "@/lib/server/auth";
import { loadModel, notificationsFor } from "@/lib/server/model";

export default async function AdminPage({ searchParams }: { searchParams: PageQuery }) {
  const user = await requireAdmin();
  const query = await searchParams;
  const model = loadModel();
  const online = AGENTS.filter((a) => model.states[a.id].status === "online").length;
  const forAdmin = model.decisions.filter((d) => d.pending && (d.approver === "coo" || d.escalation || d.status === "needs_review"));
  const pending = model.decisions.filter((d) => d.pending).length;
  const overdue = notificationsFor(model, user).filter((n) => n.overdue).length;

  return (
    <>
      <Flash query={query} />
      <Hero eyebrow="Control center" title={model.scenario.title} description={model.scenario.summary} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Agents online" icon="agents" value={`${online}/${AGENTS.length}`} progress={online / AGENTS.length} tone={online === AGENTS.length ? "success" : "caution"} hint="Connected to the orchestrator" />
        <Stat label="Open suggestions" icon="inbox" value={pending} hint="Across all departments" />
        <Stat label="Need your attention" icon="alert" value={forAdmin.length} tone="caution" hint="Escalated, COO or re-review" />
        <Stat label="Overdue alerts" icon="clock" value={overdue} tone={overdue ? "critical" : "success"} hint={overdue ? "Backup contact notified" : "All acknowledged in time"} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
      <Panel title="Connected agents">
        <p className="mb-4 text-caption text-muted">Select an agent to change its settings and connections.</p>
        <HubMap settings={model.settings} states={model.states} />
      </Panel>

      <Panel title="Waiting for you, escalated or needing re-review">
        {forAdmin.length ? <SuggestionsTable decisions={forAdmin} /> : <Empty>Nothing needs you right now.</Empty>}
      </Panel>

      <AircraftPanel model={model} user={user} back="/admin" />

      <Panel title="A31: data that conflicts between sources">
        <ConflictsTable conflicts={model.scenario.conflicts} />
      </Panel>

      <Panel title="Scenario">
        <form action={resetScenario}>
          <input type="hidden" name="back" value="/admin" />
          <button type="submit" className="btn-danger">
            Restart scenario
          </button>
        </form>
        <p className="mt-3 text-caption text-muted">Clears decisions, releases, aircraft clearances and acknowledgments. Settings, users and the audit log are kept.</p>
      </Panel>
        </div>
        <Inspector model={model} user={user} />
      </div>
    </>
  );
}
