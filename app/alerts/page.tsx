import { NotificationList } from "@/components/notifications";
import { ProblemsTable } from "@/components/problems-table";
import { Flash, Hero, Panel, type PageQuery } from "@/components/ui";
import { PRIORITIES, PRIORITY_LABEL, PRIORITY_MEANING } from "@/lib/engine/alerts";
import { requireUser } from "@/lib/server/auth";
import { loadModel, notificationsFor } from "@/lib/server/model";
import { canSee } from "@/lib/server/permissions";

export default async function AlertsPage({ searchParams }: { searchParams: PageQuery }) {
  const user = await requireUser();
  const query = await searchParams;
  const model = loadModel();

  return (
    <>
      <Flash query={query} />
      <Hero eyebrow="Alerts" title="Alerts and problems" description="Acknowledge an alert to show that someone is handling it. Nothing is sent outside this prototype." />
      <Panel title="Alerts">
        <NotificationList items={notificationsFor(model, user)} alerts={model.alerts} back="/alerts" />
      </Panel>
      <Panel title="Problems">
        <ProblemsTable issues={model.issues.filter((i) => canSee(user, i.visibleTo))} />
      </Panel>
      <Panel title="What the alert levels mean">
        <dl className="grid gap-3 sm:grid-cols-2">
          {PRIORITIES.map((p) => (
            <div key={p} className="panel-tint">
              <dt className="text-ui font-semibold text-ink">{PRIORITY_LABEL[p]}</dt>
              <dd className="mt-1 text-caption text-muted">{PRIORITY_MEANING[p]}</dd>
            </div>
          ))}
        </dl>
      </Panel>
    </>
  );
}
