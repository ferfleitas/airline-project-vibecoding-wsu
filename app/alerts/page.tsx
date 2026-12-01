import { NotificationList } from "@/components/notifications";
import { ProblemsTable } from "@/components/problems-table";
import { Flash, type PageQuery } from "@/components/ui";
import { PRIORITIES, PRIORITY_LABEL, PRIORITY_MEANING } from "@/lib/engine/alerts";
import { requireUser } from "@/lib/server/auth";
import { loadModel, notificationsFor } from "@/lib/server/model";
import { canSee } from "@/lib/server/permissions";

export default async function AlertsPage({ searchParams }: { searchParams: PageQuery }) {
  const user = await requireUser();
  const query = await searchParams;
  const model = loadModel();
  const issues = model.issues.filter((i) => canSee(user, i.visibleTo));

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <Flash query={query} />
      <header>
        <div className="eyebrow">Alerts</div>
        <h1 className="h1 mt-1">Alerts and problems</h1>
        <p className="mt-2 max-w-2xl text-ui text-muted">
          {user.level === "viewer" ? "Acknowledging marks an alert as read for you. A manager still has to answer it." : "Acknowledge an alert to show that someone is handling it."} Nothing is sent outside this prototype.
        </p>
      </header>

      <NotificationList items={notificationsFor(model, user)} alerts={model.alerts} back="/alerts" />

      <section className="space-y-3">
        <h2 className="h2">More detail</h2>
        <details className="card p-0">
          <summary className="cursor-pointer px-5 py-4 text-title text-ink">All problems ({issues.length})</summary>
          <div className="px-5 pb-5">
            <ProblemsTable issues={issues} />
          </div>
        </details>
        <details className="card p-0">
          <summary className="cursor-pointer px-5 py-4 text-title text-ink">What the alert levels mean</summary>
          <dl className="grid gap-3 px-5 pb-5 sm:grid-cols-2">
            {PRIORITIES.map((p) => (
              <div key={p} className="panel-tint">
                <dt className="text-ui font-semibold text-ink">{PRIORITY_LABEL[p]}</dt>
                <dd className="mt-1 text-caption text-muted">{PRIORITY_MEANING[p]}</dd>
              </div>
            ))}
          </dl>
        </details>
      </section>
    </div>
  );
}
