"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Icon } from "@/components/shell/icon";
import { parseNotifications, type NotificationItem } from "@/lib/notification-types";
import { cn } from "@/lib/utils";

type Status = "loading" | "ready" | "failed";

export function NotificationBell() {
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [status, setStatus] = useState<Status>("loading");

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    void loadNotifications(controller.signal).then((list) => {
      if (!active) return;
      if (!list) {
        setStatus((current) => (current === "ready" ? current : "failed"));
        return;
      }
      setItems(list.items);
      setStatus("ready");
    });
    return () => {
      active = false;
      controller.abort();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      buttonRef.current?.focus();
    }
    function onPointer(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (!rootRef.current?.contains(target)) setOpen(false);
    }
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const active = document.activeElement;
      if (active instanceof HTMLAnchorElement && panel.contains(active)) return;
      const first = panel.querySelector("a");
      if (first instanceof HTMLAnchorElement) {
        first.focus();
        return;
      }
      if (active !== panel) panel.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, items]);

  const count = items.length;
  const label = count > 0 ? `Notifications, ${count}` : "Notifications";

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="relative rounded-md p-1 text-on-command/80 hover:text-on-command focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
      >
        <Icon name="notifications" className="text-[20px]" />
        {count > 0 ? <span className="absolute right-0 top-0 h-2 w-2 rounded-full bg-critical ring-2 ring-command" /> : null}
      </button>
      {open ? (
        <div
          ref={panelRef}
          id={panelId}
          role="menu"
          aria-label="Notifications"
          tabIndex={-1}
          onKeyDown={onMenuKey}
          className="absolute right-0 top-full z-50 mt-1 flex max-h-[min(70vh,28rem)] w-[min(20rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-xl border border-hairline bg-canvas text-ink shadow-sm outline-none"
        >
          <p className="shrink-0 border-b border-hairline px-3 py-2 text-[11px] text-muted">
            Local console notices. Nothing is sent.
          </p>
          <PanelBody items={items} status={status} onChoose={() => setOpen(false)} />
        </div>
      ) : null}
    </div>
  );
}

function PanelBody({
  items,
  status,
  onChoose,
}: {
  items: NotificationItem[];
  status: Status;
  onChoose: () => void;
}) {
  if (items.length === 0) {
    const message = status === "failed"
      ? "Notifications could not be loaded."
      : status === "loading"
        ? "Loading notifications…"
        : "No notifications yet.";
    return <p className="px-3 py-3 text-[13px] text-muted">{message}</p>;
  }

  return (
    <ul className="overflow-y-auto px-1 py-1">
      {items.map((item, index) => {
        const previous = items[index - 1];
        const divided = index > 0 && (item.id === "all-approvals" || (item.id.startsWith("log:") && previous !== undefined && !previous.id.startsWith("log:")));
        const when = rowWhen(item);
        return (
          <li key={item.id} role="none" className={cn(divided && "mt-1 border-t border-hairline pt-1")}>
            <Link
              href={item.href}
              role="menuitem"
              onClick={onChoose}
              className="flex flex-col gap-0.5 rounded-lg px-2 py-1.5 outline-none hover:bg-surface focus-visible:bg-primary-tint"
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate text-[13px] font-semibold text-ink">{item.title}</span>
                {when ? (
                  item.at ? (
                    <time dateTime={item.at} className="shrink-0 text-[11px] text-muted">{when}</time>
                  ) : (
                    <span className="shrink-0 text-[11px] text-muted">{when}</span>
                  )
                ) : null}
              </span>
              <span className="line-clamp-2 text-[12px] text-muted">{item.detail}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function onMenuKey(event: ReactKeyboardEvent<HTMLDivElement>) {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && event.key !== "Home" && event.key !== "End") return;
  const links = menuLinks(event.currentTarget);
  if (links.length === 0) return;
  event.preventDefault();
  const current = document.activeElement;
  const index = links.findIndex((link) => link === current);
  const next = event.key === "Home"
    ? 0
    : event.key === "End"
      ? links.length - 1
      : event.key === "ArrowDown"
        ? index < 0 ? 0 : (index + 1) % links.length
        : index <= 0 ? links.length - 1 : index - 1;
  links[next]?.focus();
}

function menuLinks(root: HTMLElement): HTMLAnchorElement[] {
  const links: HTMLAnchorElement[] = [];
  for (const node of root.querySelectorAll("a")) {
    if (node instanceof HTMLAnchorElement) links.push(node);
  }
  return links;
}

async function loadNotifications(signal: AbortSignal) {
  try {
    const response = await fetch("/api/notifications", { cache: "no-store", signal });
    if (!response.ok) return null;
    return parseNotifications(await response.json());
  } catch (error: unknown) {
    if (error instanceof DOMException && error.name === "AbortError") return null;
    return null;
  }
}

function rowWhen(item: NotificationItem): string {
  if (item.id === "all-approvals") return "";
  return notificationWhen(item.at);
}

function notificationWhen(at: string, now = Date.now()): string {
  if (!at) return "Open";
  const time = Date.parse(at);
  if (Number.isNaN(time)) return "Recorded";
  const minutes = Math.floor(Math.max(0, now - time) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(time);
}
