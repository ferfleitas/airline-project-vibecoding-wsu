import { markAllRead, markRead } from "@/app/actions";
import type { Notification } from "@/lib/server/model";
import { SeverityBadge } from "./ui";

export function NotificationList({ items, back, limit = 8 }: { items: Notification[]; back: string; limit?: number }) {
  if (items.length === 0) {
    return <p className="text-ui text-muted">Sin avisos para tu rol.</p>;
  }
  const unread = items.filter((n) => !n.read);
  const shown = [...unread, ...items.filter((n) => n.read)].slice(0, limit);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-caption text-muted">
          {unread.length} sin leer de {items.length}
        </span>
        {unread.length > 0 ? (
          <form action={markAllRead}>
            <input type="hidden" name="back" value={back} />
            <button type="submit" className="btn-ghost h-8 px-3">
              Marcar todos como leídos
            </button>
          </form>
        ) : null}
      </div>
      <ul className="space-y-3">
        {shown.map((n) => (
          <li key={n.id} className={`rounded-control border border-hairline p-4 ${n.read ? "bg-surface opacity-70" : "bg-canvas"}`}>
            <div className="flex flex-wrap items-center gap-2">
              <SeverityBadge severity={n.severity} />
              <span className="text-ui font-semibold text-ink">{n.title}</span>
            </div>
            <p className="mt-2 text-caption text-body">{n.message}</p>
            <p className="mt-2 text-caption text-ink">
              <span className="font-semibold">Posible solución:</span> {n.suggestion}
            </p>
            <div className="mt-3 flex items-center justify-between gap-2">
              <a href={n.link} className="text-caption font-medium text-primary hover:text-primary-pressed">
                Ver detalle
              </a>
              {!n.read ? (
                <form action={markRead}>
                  <input type="hidden" name="notificationId" value={n.id} />
                  <button type="submit" className="text-caption text-muted hover:text-ink">
                    Marcar leído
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
