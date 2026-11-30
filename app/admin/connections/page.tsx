import { AppsTable } from "@/components/apps-table";
import { Flash, Hero, Panel, Stat, type PageQuery } from "@/components/ui";
import { APPS } from "@/lib/engine/catalog";
import { appStatus } from "@/lib/engine/status";
import { requireAdmin } from "@/lib/server/auth";
import { loadModel } from "@/lib/server/model";

export default async function ConnectionsPage({ searchParams }: { searchParams: PageQuery }) {
  const user = await requireAdmin();
  const query = await searchParams;
  const model = loadModel();
  const statuses = APPS.map((a) => appStatus(model.settings.apps[a.id]));
  const n = (status: string) => statuses.filter((s) => s === status).length;

  return (
    <>
      <Flash query={query} />
      <Hero eyebrow="Administration" title="Connections" description="Every app connected to an agent. All connections are simulated; no real system is contacted." />
      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Connected" value={n("connected")} tone="success" />
        <Stat label="Stale" value={n("stale")} tone="caution" />
        <Stat label="Down" value={n("down")} tone="critical" />
        <Stat label="Disabled" value={n("disabled")} />
      </div>
      <Panel title={`${APPS.length} apps`}>
        <AppsTable apps={APPS} model={model} user={user} back="/admin/connections" showAgent />
      </Panel>
    </>
  );
}
