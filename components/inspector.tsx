import Link from "next/link";
import { agentName } from "@/lib/engine/catalog";
import type { Model } from "@/lib/server/model";
import type { Actor } from "@/lib/server/permissions";
import { canSee } from "@/lib/server/permissions";
import { Icon } from "./icons";
import { SeverityBadge } from "./ui";

const ORDER = { critical: 0, high: 1, medium: 2 } as const;

/** Right-hand rail: open problems by severity and network telemetry. */
export function Inspector({ model, user }: { model: Model; user: Actor }) {
  const issues = model.issues.filter((i) => canSee(user, i.visibleTo) && !i.resolved).sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
  return (
    <aside className="no-print space-y-4 xl:sticky xl:top-[81px] xl:self-start" aria-label="Inspector">
      <section className="card p-0">
        <div className="flex items-center gap-2 border-b border-hairline px-5 py-3">
          <Icon name="panel" className="text-muted" />
          <h2 className="text-title text-ink">Inspector</h2>
          <span className="ml-auto badge bg-primary-tint text-primary">MCI</span>
        </div>
        <div className="p-4">
          <div className="eyebrow">Open problems · {issues.length}</div>
          {issues.length === 0 ? (
            <p className="mt-2 text-caption text-muted">No open problems.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {issues.slice(0, 6).map((i) => (
                <li key={i.id}>
                  <Link href={i.decisionId ? `/suggestions/${i.decisionId}` : "/alerts"} className="block rounded-control bg-surface p-3 hover:bg-surface-raised">
                    <div className="flex items-center gap-2">
                      <SeverityBadge value={i.severity} />
                      <span className="truncate text-caption text-muted">{agentName(i.agentId)}</span>
                    </div>
                    <div className="mt-1 text-caption font-semibold text-ink">{i.title}</div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
      <section className="card p-0">
        <div className="border-b border-hairline px-5 py-3">
          <h2 className="text-title text-ink">Telemetry</h2>
        </div>
        <dl className="grid grid-cols-2 gap-2 p-4">
          {model.scenario.indicators.slice(0, 6).map((i) => (
            <div key={i.label} className="rounded-control bg-surface p-3">
              <dt className="text-caption text-muted">{i.label}</dt>
              <dd className="mt-0.5 text-ui font-semibold text-ink">{i.value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </aside>
  );
}
