import Link from "next/link";
import { acknowledge } from "@/app/actions/suggestions";
import { ALERT_CHANNELS, PRIORITIES, PRIORITY_LABEL, type AlertSettings } from "@/lib/engine/alerts";
import { departmentName } from "@/lib/engine/catalog";
import type { Notification } from "@/lib/server/model";
import { Empty, SeverityBadge, Tag } from "./ui";

function AlertCard({ n, alerts, back }: { n: Notification; alerts: AlertSettings; back: string }) {
  const channel = (id: string) => ALERT_CHANNELS.find((c) => c.id === id)?.label ?? id;
  return (
    <li className={`rounded-control border p-4 ${n.overdue ? "border-critical/50" : "border-hairline"} ${n.read ? "bg-surface" : "bg-canvas"}`}>
      <div className="flex flex-wrap items-center gap-2">
        <SeverityBadge value={n.severity} />
        <span className="text-ui font-semibold text-ink">{n.title}</span>
        {n.overdue ? <Tag tone="critical">Not answered in time</Tag> : null}
      </div>
      <p className="mt-2 text-caption text-body">{n.message}</p>
      <p className="mt-2 text-caption text-ink">
        <span className="font-semibold">Possible solution:</span> {n.suggestion}
      </p>
      <details className="mt-2">
        <summary className="cursor-pointer text-caption text-muted">Who is told and how</summary>
        <p className="mt-1 text-caption text-muted">
          {departmentName(n.departmentId)}: {alerts.departments[n.departmentId].recipients} · {alerts.channels[n.priority].map(channel).join(", ")}
          {alerts.ackSeconds[n.priority] > 0 ? ` · respond within ${alerts.ackSeconds[n.priority]} s` : ""}
          {n.overdue ? ` · escalate to ${alerts.departments[n.departmentId].backupName} (${alerts.departments[n.departmentId].backupChannel})` : ""}
        </p>
      </details>
      <div className="mt-3 flex items-center justify-between gap-2">
        <Link href={n.link} className="text-caption font-medium text-primary">
          View details
        </Link>
        {!n.read ? (
          <form action={acknowledge}>
            <input type="hidden" name="notificationId" value={n.id} />
            <input type="hidden" name="back" value={back} />
            <button type="submit" className="btn-secondary h-8 px-3">
              Acknowledge
            </button>
          </form>
        ) : null}
      </div>
    </li>
  );
}

/** Alerts grouped by level. Emergency and Urgent start open; answered alerts are folded away. */
export function NotificationList({ items, alerts, back }: { items: Notification[]; alerts: AlertSettings; back: string }) {
  if (items.length === 0) return <Empty>No alerts for you.</Empty>;
  const open = items.filter((n) => !n.read);
  const done = items.filter((n) => n.read);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-ui text-muted">
          {open.length ? `${open.length} to answer` : "All answered"} · {items.length} in total
        </span>
        {open.length > 0 ? (
          <form action={acknowledge}>
            <input type="hidden" name="back" value={back} />
            <button type="submit" className="btn-secondary h-8 px-3">
              Acknowledge all
            </button>
          </form>
        ) : null}
      </div>

      {PRIORITIES.map((p, i) => {
        const group = open.filter((n) => n.priority === p);
        if (group.length === 0) return null;
        const late = group.filter((n) => n.overdue).length;
        return (
          <details key={p} open={i < 2} className="card p-0">
            <summary className="flex cursor-pointer items-center gap-3 px-5 py-4">
              <span className="text-title text-ink">{PRIORITY_LABEL[p]}</span>
              <Tag tone={i < 2 ? "critical" : "neutral"}>{group.length}</Tag>
              {late ? <Tag tone="critical">{late} not answered in time</Tag> : null}
            </summary>
            <ul className="space-y-3 px-5 pb-5">
              {group.map((n) => (
                <AlertCard key={n.id} n={n} alerts={alerts} back={back} />
              ))}
            </ul>
          </details>
        );
      })}

      {done.length ? (
        <details className="card p-0">
          <summary className="cursor-pointer px-5 py-4 text-title text-ink">Already answered ({done.length})</summary>
          <ul className="space-y-3 px-5 pb-5">
            {done.map((n) => (
              <AlertCard key={n.id} n={n} alerts={alerts} back={back} />
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
