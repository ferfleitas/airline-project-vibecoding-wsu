import Link from "next/link";
import { acknowledge } from "@/app/actions/suggestions";
import { ALERT_CHANNELS, PRIORITIES, type AlertSettings } from "@/lib/engine/alerts";
import { departmentName } from "@/lib/engine/catalog";
import type { Notification } from "@/lib/server/model";
import { Empty, LevelBadge, Tag } from "./ui";

const responseTime = (seconds: number) => (seconds === 0 ? "No response needed" : seconds < 120 ? `Respond within ${seconds} s` : `Respond within ${Math.round(seconds / 60)} min`);

/** One line per alert. The explanation stays folded until someone asks for it. */
function AlertRow({ n, alerts, back }: { n: Notification; alerts: AlertSettings; back: string }) {
  const channel = (id: string) => ALERT_CHANNELS.find((c) => c.id === id)?.label ?? id;
  return (
    <li className="flex flex-wrap items-start gap-3 py-3">
      <details className="min-w-0 flex-1 basis-64">
        <summary className="cursor-pointer">
          <span className="text-ui font-medium text-ink">{n.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-2 pl-4 text-caption text-muted">
            {responseTime(alerts.ackSeconds[n.priority])}
            {n.overdue ? <Tag tone="critical" icon="clock">Not answered in time</Tag> : null}
          </span>
        </summary>
        <div className="mt-2 space-y-2 pl-4 text-caption text-body">
          <p>{n.message}</p>
          <p>
            <span className="font-semibold text-ink">Possible solution:</span> {n.suggestion}
          </p>
          <p className="text-muted">
            Told: {alerts.departments[n.departmentId].recipients} · {alerts.channels[n.priority].map(channel).join(", ")}
            {n.overdue ? ` · escalate to ${alerts.departments[n.departmentId].backupName} (${alerts.departments[n.departmentId].backupChannel})` : ""}
          </p>
          <Link href={n.link} className="inline-block font-medium text-primary">
            View details
          </Link>
        </div>
      </details>
      {!n.read ? (
        <form action={acknowledge}>
          <input type="hidden" name="notificationId" value={n.id} />
          <input type="hidden" name="back" value={back} />
          <button type="submit" className="btn-secondary" aria-label={`Acknowledge: ${n.title}`}>
            Acknowledge
          </button>
        </form>
      ) : null}
    </li>
  );
}

function ByDepartment({ items, alerts, back }: { items: Notification[]; alerts: AlertSettings; back: string }) {
  const departments = [...new Set(items.map((n) => n.departmentId))];
  return (
    <div className="px-5 pb-3">
      {departments.map((id) => (
        <div key={id}>
          {departments.length > 1 ? <h3 className="eyebrow mt-3">{departmentName(id)}</h3> : null}
          <ul className="divide-y divide-hairline">
            {items
              .filter((n) => n.departmentId === id)
              .map((n) => (
                <AlertRow key={n.id} n={n} alerts={alerts} back={back} />
              ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Alerts grouped by level, then department. Emergency and Urgent start open; answered alerts are folded away. */
export function NotificationList({ items, alerts, back }: { items: Notification[]; alerts: AlertSettings; back: string }) {
  if (items.length === 0) return <Empty>No alerts for you.</Empty>;
  const open = items.filter((n) => !n.read);
  const done = items.filter((n) => n.read);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-ui text-muted">
          {open.length ? `${open.length} to answer` : "All answered"} · {items.length} in total
        </span>
        {open.length > 0 ? (
          <form action={acknowledge}>
            <input type="hidden" name="back" value={back} />
            <button type="submit" className="btn-ghost">
              Acknowledge all {open.length}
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
            <summary className="flex cursor-pointer flex-wrap items-center gap-3 px-5 py-4">
              <LevelBadge priority={p} />
              <span className="text-title text-ink">
                {group.length} alert{group.length === 1 ? "" : "s"}
              </span>
              {late ? <span className="text-caption font-semibold text-critical-ink">{late} not answered in time</span> : null}
            </summary>
            <ByDepartment items={group} alerts={alerts} back={back} />
          </details>
        );
      })}

      {done.length ? (
        <details className="card p-0">
          <summary className="cursor-pointer px-5 py-4 text-title text-ink">Already answered ({done.length})</summary>
          <ByDepartment items={done} alerts={alerts} back={back} />
        </details>
      ) : null}
    </div>
  );
}
