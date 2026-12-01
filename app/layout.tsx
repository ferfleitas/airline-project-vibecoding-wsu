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
  title: "Ops Console",
  description: "Department backoffice for the MCI ground stop exercise.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  const model = user ? loadModel() : null;

  let operate: NavItem[] = [];
  let system: NavItem[] = [];
  if (user && model) {
    const admin = isAdmin(user);
    // Counts only what asks for this person now, not everything that is open.
    const urgent = notificationsFor(model, user).filter((n) => !n.read && (n.priority === "P0" || n.priority === "P1")).length;
    const waiting = model.decisions.filter((d) =>
      admin ? d.pending && (d.approver === "coo" || d.escalation || d.status === "needs_review") : canDecide(user, model.permissions, d),
    ).length;
    operate = [
      { href: admin ? "/admin" : "/dashboard", label: admin ? "Overview" : "Home", icon: "overview" },
      { href: "/suggestions", label: "Decisions", icon: "inbox", count: waiting, countLabel: "waiting for you" },
      ...(admin ? ([{ href: "/admin/flights", label: "Flights", icon: "plane" }] as NavItem[]) : []),
      { href: "/alerts", label: "Alerts", icon: "bell", count: urgent, countLabel: "emergency or urgent" },
      admin ? { href: "/admin/agents", label: "Departments", icon: "agents" } : { href: "/status", label: "My agent", icon: "agents" },
      { href: "/report", label: "Report", icon: "report" },
    ];
    system = admin
      ? [
          { href: "/admin/connections", label: "Connections", icon: "plug" },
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
            <header className="no-print sticky top-0 z-30 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-hairline bg-canvas px-4 py-2.5 md:px-6">
              <Link href={homeFor(user)} className="flex items-center gap-2.5">
                <Logo className="h-8 w-8" />
                <span className="text-title font-semibold text-ink">Ops Console</span>
              </Link>
              <span className="hidden items-center gap-2 text-ui md:flex">
                <Icon name="alert" className="h-4 w-4 text-critical-ink" />
                <span className="font-semibold text-ink">MCI ground stop</span>
                <span className="text-muted">reopening unknown</span>
              </span>
              <div className="ml-auto flex items-center gap-3">
                {model ? <LiveClock startedAt={model.startedAt} /> : null}
                <span className="inline-flex rounded-pill bg-caution-tint px-2.5 py-1 text-caption font-semibold text-caution-ink">SIMULATION</span>
                <details className="relative">
                  <summary className="flex cursor-pointer list-none items-center gap-2 rounded-control p-1 hover:bg-surface-raised" aria-label={`Account menu, ${user.name}`}>
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-command text-caption font-semibold text-on-command">{initials}</span>
                    <span className="hidden text-caption font-medium text-muted lg:inline">{user.level === "admin" ? "Admin / COO" : `${departmentName(user.departmentId)}${user.level === "viewer" ? " · read-only" : ""}`}</span>
                  </summary>
                  <div className="absolute right-0 mt-2 w-64 rounded-card border border-hairline bg-canvas p-4 shadow-lg">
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
              <aside className="no-print border-b border-hairline bg-canvas md:sticky md:top-[57px] md:h-[calc(100vh-57px)] md:w-56 md:shrink-0 md:overflow-y-auto md:border-b-0 md:border-r">
                <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-3 py-3 md:flex-col md:overflow-visible md:py-5">
                  <NavLinks items={operate} />
                  <div className="eyebrow hidden px-3 pb-1 pt-5 md:block">System</div>
                  <NavLinks items={system} />
                </nav>
              </aside>
              <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">
                <div className="mx-auto max-w-6xl space-y-6">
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
