import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";
import { Icon } from "@/components/icons";
import { LiveClock } from "@/components/live-clock";
import { Logo } from "@/components/logo";
import { NavLinks, type NavItem } from "@/components/nav-links";
import { departmentName } from "@/lib/engine/catalog";
import { getCurrentUser, homeFor } from "@/lib/server/auth";
import { loadModel, notificationsFor } from "@/lib/server/model";
import { LEVEL_LABEL, canDecide, isAdmin } from "@/lib/server/permissions";
import { logout } from "./actions/session";

export const metadata: Metadata = {
  title: "Southwest Ops Console",
  description: "Department backoffice for the MCI ground stop exercise.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  const model = user ? loadModel() : null;

  let operate: NavItem[] = [];
  let system: NavItem[] = [];
  let unread = 0;
  if (user && model) {
    unread = notificationsFor(model, user).filter((n) => !n.read).length;
    const waiting = model.decisions.filter((d) => canDecide(user, model.permissions, d)).length;
    operate = [
      isAdmin(user) ? { href: "/admin", label: "Overview", icon: "overview" } : { href: "/dashboard", label: "Overview", icon: "overview" },
      { href: "/suggestions", label: "Approvals", icon: "inbox", count: waiting },
      ...(isAdmin(user) ? [{ href: "/admin/flights", label: "Flights", icon: "plane" } as NavItem, { href: "/admin/agents", label: "Agents", icon: "agents" } as NavItem] : [{ href: "/status", label: "Agents and apps", icon: "agents" } as NavItem]),
      { href: "/alerts", label: "Alerts", icon: "bell", count: unread },
      { href: "/report", label: "Report", icon: "report" },
    ];
    system = isAdmin(user)
      ? [
          { href: "/admin/connections", label: "Integrations", icon: "plug" },
          { href: "/admin/alerts", label: "Alert rules", icon: "sliders" },
          { href: "/admin/users", label: "Users and access", icon: "users" },
          { href: "/admin/audit", label: "Audit log", icon: "history" },
          { href: "/settings", label: "Settings", icon: "settings" },
        ]
      : [{ href: "/settings", label: "Settings", icon: "settings" }];
  }
  const initials = user?.name.split(" ").map((p) => p[0]).slice(0, 2).join("") ?? "";

  return (
    <html lang="en" data-theme={user?.theme ?? "system"}>
      <body className="min-h-screen antialiased">
        {user ? (
          <div className="flex min-h-screen flex-col">
            <header className="no-print sticky top-0 z-30 flex items-center gap-3 border-b border-hairline bg-canvas/80 px-4 py-2.5 backdrop-blur-xl backdrop-saturate-150 md:px-6">
              <Link href={homeFor(user)} className="flex items-center gap-2.5">
                <Logo className="h-8 w-8" />
                <span className="font-display text-title font-semibold text-ink">
                  Southwest <span className="text-caption font-medium tracking-wider text-muted">OPS</span>
                </span>
              </Link>
              <span className="hidden items-center gap-1.5 rounded-pill bg-success-tint px-2.5 py-1 text-caption font-semibold text-success sm:inline-flex">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-success" /> SYSTEM LIVE
              </span>
              <form action="/suggestions" className="relative mx-auto hidden max-w-md flex-1 md:block" role="search">
                <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
                <input name="q" type="search" placeholder="Search suggestions, flights, aircraft, agents…" aria-label="Search" className="field h-9 rounded-pill border-transparent bg-surface-raised pl-9 text-caption" />
              </form>
              <div className="ml-auto flex items-center gap-3 md:ml-0">
                <LiveClock />
                <Link href="/alerts" aria-label={`Alerts, ${unread} unacknowledged`} className="relative grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-surface-raised hover:text-ink">
                  <Icon name="bell" className="h-5 w-5" />
                  {unread ? <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-critical ring-2 ring-canvas" /> : null}
                </Link>
                <details className="relative">
                  <summary className="grid h-9 w-9 cursor-pointer list-none place-items-center rounded-full bg-command text-caption font-semibold text-on-command transition active:scale-95" aria-label="Account menu">
                    {initials}
                  </summary>
                  <div className="absolute right-0 mt-2 w-64 rounded-card border border-hairline bg-canvas p-4">
                    <div className="text-ui font-semibold text-ink">{user.name}</div>
                    <div className="text-caption text-muted">
                      {departmentName(user.departmentId)} · {LEVEL_LABEL[user.level]}
                    </div>
                    <form action={logout} className="mt-3">
                      <button type="submit" className="btn-secondary w-full">
                        <Icon name="logout" /> Sign out
                      </button>
                    </form>
                  </div>
                </details>
              </div>
            </header>

            <div className="flex flex-1 flex-col md:flex-row">
              <aside className="no-print border-b border-hairline bg-surface md:sticky md:top-[57px] md:h-[calc(100vh-57px)] md:w-60 md:shrink-0 md:overflow-y-auto md:border-b-0 md:border-r">
                <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-3 py-3 md:flex-col md:overflow-visible md:py-5">
                  <div className="eyebrow hidden px-3 pb-1 md:block">Operate</div>
                  <NavLinks items={operate} />
                  <div className="eyebrow hidden px-3 pb-1 pt-5 md:block">System</div>
                  <NavLinks items={system} />
                </nav>
              </aside>
              <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">
                <div className="mx-auto max-w-[88rem] space-y-6">
                  {model && !model.scenario.orchestratorOnline ? (
                    <div role="alert" className="flex items-center gap-2 rounded-control bg-critical-tint px-4 py-3 text-ui font-semibold text-critical-ink">
                      <Icon name="alert" /> Orchestrator offline: suggestions are not ranked. Work from the raw options.
                    </div>
                  ) : null}
                  {children}
                </div>
              </main>
            </div>
          </div>
        ) : (
          <main className="px-4 py-6">{children}</main>
        )}
      </body>
    </html>
  );
}
