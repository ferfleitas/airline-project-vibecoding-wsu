import Link from "next/link";
import { acknowledge } from "@/app/actions/suggestions";
import { ALERT_CHANNELS, PRIORITY_LABEL, type AlertSettings } from "@/lib/engine/alerts";
import { departmentName } from "@/lib/engine/catalog";
import type { Notification } from "@/lib/server/model";
import { SeverityBadge, Tag } from "./ui";

export function NotificationList({ items, alerts, back, limit }: { items: Notification[]; alerts: AlertSettings; back: string; limit?: number }) {
  if (items.length === 0) return <p className="text-ui text-muted">No alerts for you.</p>;
  const unread = items.filter((n) => !n.read).length;
  const channel = (id: string) => ALERT_CHANNELS.find((c) => c.id === id)?.label ?? id;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-caption text-muted">
          {unread} unacknowledged of {items.length}
        </span>
        {unread > 0 ? (
          <form action={acknowledge}>
            <input type="hidden" name="back" value={back} />
            <button type="submit" className="btn-ghost h-8 px-3">
              Acknowledge all
            </button>
          </form>
        ) : null}
      </div>
      <ul className="space-y-3">
        {items.slice(0, limit ?? items.length).map((n) => (
          <li key={n.id} className={`rounded-control border p-4 ${n.overdue ? "border-critical/50" : "border-hairline"} ${n.read ? "bg-surface opacity-70" : "bg-canvas"}`}>
            <div className="flex flex-wrap items-center gap-2">
              <Tag tone={n.priority === "P0" || n.priority === "P1" ? "critical" : "neutral"}>{PRIORITY_LABEL[n.priority]}</Tag>
              <SeverityBadge value={n.severity} />
              <span className="text-ui font-semibold text-ink">{n.title}</span>
              {n.overdue ? <Tag tone="critical">Overdue</Tag> : null}
            </div>
            <p className="mt-2 text-caption text-body">{n.message}</p>
            <p className="mt-2 text-caption text-ink">
              <span className="font-semibold">Possible solution:</span> {n.suggestion}
            </p>
            <p className="mt-2 text-caption text-muted">
              {departmentName(n.departmentId)}: {alerts.departments[n.departmentId].recipients} · {alerts.channels[n.priority].map(channel).join(", ")}
              {alerts.ackSeconds[n.priority] > 0 ? ` · respond within ${alerts.ackSeconds[n.priority]} s` : ""}
              {n.overdue ? ` · escalate to ${alerts.departments[n.departmentId].backupName} (${alerts.departments[n.departmentId].backupChannel})` : ""}
            </p>
            <div className="mt-3 flex items-center justify-between gap-2">
              <Link href={n.link} className="text-caption font-medium text-primary hover:text-primary-pressed">
                View details
              </Link>
              {!n.read ? (
                <form action={acknowledge}>
                  <input type="hidden" name="notificationId" value={n.id} />
                  <input type="hidden" name="back" value={back} />
                  <button type="submit" className="text-caption text-muted hover:text-ink">
                    Acknowledge
                  </button>
                </form>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
