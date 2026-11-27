"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { GlobalSearch } from "@/components/shell/global-search";
import { Icon } from "@/components/shell/icon";
import { InspectorDialog } from "@/components/shell/inspector-dialog";
import { useOpsVersion } from "@/components/shell/ops-version";
import { NotificationBell } from "@/components/shell/notification-bell";
import { cn } from "@/lib/utils";

export type NavId =
  | "overview"
  | "approvals"
  | "airport"
  | "agents"
  | "orchestration"
  | "executions"
  | "configuration"
  | "audit"
  | "settings"
  | "help";

const PauseContext = createContext({ paused: false, toggle: () => {} });

export function useAgentsPaused() {
  return useContext(PauseContext);
}

type NavItem = { id: NavId; href: string; label: string; icon: string };

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Operations",
    items: [
      { id: "overview", href: "/", label: "Overview", icon: "grid_view" },
      { id: "approvals", href: "/desk", label: "Decision Room", icon: "fact_check" },
      { id: "airport", href: "/airport", label: "Airport", icon: "connecting_airports" },
    ],
  },
  {
    title: "AI control",
    items: [
      { id: "agents", href: "/agents", label: "Agents", icon: "smart_toy" },
      { id: "orchestration", href: "/orchestration", label: "Orchestration", icon: "hub" },
      { id: "executions", href: "/executions", label: "Executions", icon: "timeline" },
    ],
  },
  {
    title: "Governance",
    items: [
      { id: "configuration", href: "/configuration", label: "Configuration", icon: "tune" },
      { id: "audit", href: "/audit", label: "Audit", icon: "receipt_long" },
      { id: "settings", href: "/settings", label: "Settings", icon: "settings" },
    ],
  },
];

export function ConsoleShell({
  active,
  approvals = 0,
  inspector,
  inspectorOpen,
  onInspectorOpenChange,
  children,
}: {
  active: NavId;
  approvals?: number;
  inspector?: ReactNode;
  inspectorOpen?: boolean;
  onInspectorOpenChange?: (open: boolean) => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [ownInspectorOpen, setOwnInspectorOpen] = useState(false);
  const showInspector = Boolean(inspector) && (inspectorOpen ?? ownInspectorOpen);

  function setInspectorOpen(next: boolean) {
    setOwnInspectorOpen(next);
    onInspectorOpenChange?.(next);
  }
  const headerSearch = useRef<HTMLInputElement>(null);
  const drawerSearch = useRef<HTMLInputElement>(null);
  const pauseKnown = useRef(false);

  useEffect(() => {
    void fetch("/api/runtime", { cache: "no-store" })
      .then((response) => response.json())
      .then((body: unknown) => {
        if (pauseKnown.current || typeof body !== "object" || body === null) return;
        pauseKnown.current = true;
        const record = Object.fromEntries(Object.entries(body));
        if (typeof record.paused === "boolean") setPaused(record.paused);
      })
      .catch(() => undefined);
  }, []);

  function togglePaused() {
    pauseKnown.current = true;
    const next = !paused;
    setPaused(next);
    void fetch("/api/runtime", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ paused: next }),
    })
      .then((response) => {
        if (!response.ok) setPaused(!next);
      })
      .catch(() => setPaused(!next));
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
      event.preventDefault();
      const header = headerSearch.current;
      if (header && header.offsetParent !== null) {
        header.focus();
        header.select();
        return;
      }
      setOpen(true);
      window.requestAnimationFrame(() => drawerSearch.current?.focus());
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const opsVersion = useOpsVersion();

  return (
    <PauseContext.Provider value={{ paused, toggle: togglePaused }}>
      <header className="fixed left-0 right-0 top-0 z-50 flex h-11 select-none items-center justify-between border-b border-white/10 bg-command px-3 text-on-command">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="flex h-8 w-8 items-center justify-center rounded-full text-on-command lg:hidden"
            aria-label={open ? "Close navigation" : "Open navigation"}
            onClick={() => setOpen((value) => !value)}
          >
            <Icon name={open ? "close" : "menu"} className="text-[20px]" />
          </button>
          <Icon name="favorite" className="text-[22px] text-critical" />
          <span className="text-[15px] font-semibold tracking-tight">
            Southwest <span className="ml-1 text-[11px] font-semibold uppercase tracking-widest text-action">Ops v{opsVersion}</span>
          </span>
        </div>
        <GlobalSearch inputId="console-search" variant="header" inputRef={headerSearch} />
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden items-center gap-1.5 rounded-full bg-white/10 px-2 py-0.5 sm:flex">
            <span className="h-2 w-2 rounded-full bg-critical" />
            <span className="text-[11px] font-medium text-on-command">Ground stop</span>
          </div>
          <div className="hidden items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 font-mono text-[12px] text-on-command xl:flex" title="Scenario clock for Wednesday 12:20 CDT. Not a live feed.">
            <span className="text-faint">CDT</span>
            <span>12:20</span>
            <span className="text-on-command/40">•</span>
            <span className="text-faint">UTC</span>
            <span>17:20</span>
          </div>
          <button
            type="button"
            onClick={togglePaused}
            aria-label={paused ? "Resume agents" : "Pause all agents"}
            aria-pressed={paused}
            className="flex h-7 items-center gap-1.5 rounded-lg bg-action px-2.5 text-[12px] font-semibold text-on-action hover:bg-action-pressed"
          >
            <Icon name={paused ? "play_circle" : "pause_circle"} className="text-[14px]" />
            <span className="hidden sm:inline">{paused ? "Resume agents" : "Pause all agents"}</span>
          </button>
          <NotificationBell />
          <div className="hidden items-center gap-2 pl-1 sm:flex">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary ring-1 ring-white/20">
              <Icon name="person" className="text-[15px] text-on-primary" />
            </div>
            <div className="hidden flex-col text-left 2xl:flex">
              <span className="text-[12px] font-medium leading-none">Dispatcher on duty</span>
              <span className="text-[10px] leading-tight text-faint">Pilot in command decides</span>
            </div>
          </div>
        </div>
      </header>

      {open ? <button type="button" aria-label="Close navigation" className="fixed inset-0 z-30 bg-command/40 lg:hidden" onClick={() => setOpen(false)} /> : null}

      <aside className={cn("fixed bottom-0 left-0 top-11 z-40 flex w-[248px] flex-col justify-between overflow-y-auto border-r border-hairline bg-canvas", open ? "flex" : "hidden lg:flex")}>
        <div className="flex flex-col py-2">
          <GlobalSearch inputId="drawer-search" variant="drawer" inputRef={drawerSearch} onNavigate={() => setOpen(false)} />
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="flex flex-col">
              <div className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-muted">{group.title}</div>
              <nav className="flex flex-col gap-0.5 px-1" aria-label={group.title}>
                {group.items.map((item) => {
                  const current = item.id === active;
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      aria-current={current ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex items-center justify-between rounded-[11px] px-2 py-1.5 text-[13px]",
                        current ? "bg-primary-container font-semibold text-on-primary" : "text-on-surface-variant hover:bg-surface-raised hover:text-on-surface",
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon name={item.icon} className="text-[18px]" />
                        {item.label}
                      </span>
                      {item.id === "approvals" && approvals > 0 ? (
                        <span className="rounded-full bg-critical-tint px-1.5 py-0.5 text-[11px] font-bold leading-none text-critical-ink">{approvals}</span>
                      ) : null}
                    </Link>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>
        <div className="flex flex-col pb-2">
          <nav className="flex flex-col gap-0.5 px-1 text-[13px] text-on-surface-variant">
            <Link
              href="/help"
              aria-current={active === "help" ? "page" : undefined}
              onClick={() => setOpen(false)}
              className={cn(
                "flex items-center gap-2.5 rounded-[11px] px-2 py-1.5",
                active === "help" ? "bg-primary-container font-semibold text-on-primary" : "hover:bg-surface-raised",
              )}
            >
              <Icon name="help" className="text-[18px]" />
              Questions
            </Link>
          </nav>
        </div>
        <div className="border-t border-hairline bg-surface p-2">
          <div className="flex items-center gap-2 rounded-[11px] border border-caution-ink/20 bg-caution-tint px-2 py-2">
            <span className="h-2 w-2 shrink-0 rounded-full bg-caution-ink" />
            <div className="min-w-0">
              <div className="truncate text-[12px] font-semibold leading-tight text-caution-ink">Wednesday 12:20</div>
              <div className="truncate text-[11px] leading-tight text-caution-ink/80">{paused ? "Agents paused" : "MCI ground stop"}</div>
            </div>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[248px]">
        <main className="min-h-screen bg-surface pt-11">
          {paused ? (
            <div className="border-b border-caution-ink/20 bg-caution-tint px-4 py-2 text-[13px] text-caution-ink">
              Agents are paused. The boards stay visible. An approval cannot be recorded until you resume them.
            </div>
          ) : null}
          {children}
        </main>
      </div>

      {inspector ? (
        <>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={showInspector}
            onClick={() => setInspectorOpen(true)}
            className="fixed bottom-4 right-4 z-30 inline-flex h-10 items-center gap-1.5 rounded-full bg-command px-4 text-[13px] font-semibold text-on-command shadow-lg ring-1 ring-white/10 hover:bg-command/90"
          >
            <Icon name="analytics" className="text-[18px]" />
            Inspector
          </button>
          <InspectorDialog open={showInspector} onOpenChange={setInspectorOpen}>
            {inspector}
          </InspectorDialog>
        </>
      ) : null}
    </PauseContext.Provider>
  );
}
