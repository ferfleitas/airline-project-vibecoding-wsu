import Link from "next/link";
import { testApp } from "@/app/actions/settings";
import { getAgent, type AppInfo } from "@/lib/engine/catalog";
import { appStatus } from "@/lib/engine/status";
import type { Model } from "@/lib/server/model";
import { canConfigureAgent, canTestApp, type Actor } from "@/lib/server/permissions";
import { AppStatusBadge, when } from "./ui";

export function AppsTable({ apps, model, user, back, showAgent }: { apps: AppInfo[]; model: Model; user: Actor; back: string; showAgent?: boolean }) {
  if (apps.length === 0) return <p className="text-ui text-muted">No connected apps.</p>;
  return (
    <div className="relative overflow-x-auto">
      <table className="data-table min-w-[640px]">
        <thead>
          <tr>
            <th>App</th>
            {showAgent ? <th>Agent</th> : null}
            <th>Status</th>
            <th>Data age</th>
            <th>Last sync</th>
            <th>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {apps.map((app) => {
            const config = model.settings.apps[app.id];
            const status = appStatus(config);
            const sync = String(model.overrides[`sync:${app.id}`]?.value ?? model.startedAt);
            return (
              <tr key={app.id}>
                <td>
                  <div className="text-ui font-semibold text-ink">{app.name}</div>
                  <div className="mt-1 text-caption text-muted">Simulated connection</div>
                </td>
                {showAgent ? <td>{getAgent(app.agentId).name}</td> : null}
                <td>
                  <AppStatusBadge value={status} />
                </td>
                <td>{status === "down" || status === "disabled" ? "—" : `${config.dataAgeMin} min (limit ${config.maxAgeMin})`}</td>
                <td>{when(sync)} UTC</td>
                <td>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {canTestApp(user, model.permissions, app.agentId) ? (
                      <form action={testApp}>
                        <input type="hidden" name="appId" value={app.id} />
                        <input type="hidden" name="back" value={back} />
                        <button type="submit" className="btn-secondary h-8 px-3">
                          Test
                        </button>
                      </form>
                    ) : null}
                    {canConfigureAgent(user, model.permissions, app.agentId) ? (
                      <Link href={`/admin/agents/${app.agentId}#connections`} className="btn-ghost h-8 px-3">
                        Configure
                      </Link>
                    ) : null}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
