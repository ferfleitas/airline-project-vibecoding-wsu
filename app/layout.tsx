import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";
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

  let main: NavItem[] = [];
  let admin: NavItem[] = [];
  if (user && model) {
    const unread = notificationsFor(model, user).filter((n) => !n.read).length;
    const waiting = model.decisions.filter((d) => canDecide(user, model.permissions, d)).length;
    main = [
      isAdmin(user) ? { href: "/admin", label: "Control center" } : { href: "/dashboard", label: "Dashboard" },
      { href: "/suggestions", label: "Suggestions", count: waiting },
      ...(isAdmin(user) ? [] : [{ href: "/status", label: "Agents and apps" }]),
      { href: "/alerts", label: "Alerts", count: unread },
      { href: "/report", label: "Report" },
      { href: "/settings", label: "My settings" },
    ];
    if (isAdmin(user)) {
      admin = [
        { href: "/admin/agents", label: "Agents" },
        { href: "/admin/connections", label: "Connections" },
        { href: "/admin/alerts", label: "Alert rules" },
        { href: "/admin/users", label: "Users and access" },
        { href: "/admin/audit", label: "Audit log" },
      ];
    }
  }

  return (
    <html lang="en" data-theme={user?.theme ?? "system"}>
      <body className="min-h-screen antialiased">
        <div className={user ? "md:flex" : ""}>
          {user ? (
            <header className="no-print bg-command text-on-command md:sticky md:top-0 md:flex md:h-screen md:w-60 md:shrink-0 md:flex-col md:overflow-y-auto">
              <Link href={homeFor(user)} className="flex items-center gap-2.5 px-4 pt-4">
                <span className="grid h-8 w-8 place-items-center rounded-control bg-action font-display text-caption font-semibold text-on-action">OC</span>
                <span className="font-display text-title font-semibold">Ops Console</span>
              </Link>
              <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-3 py-3 md:flex-col md:overflow-visible">
                <NavLinks items={main} />
                {admin.length ? (
                  <>
                    <div className="eyebrow !text-on-command/50 hidden px-3 pb-1 pt-5 md:block">Administration</div>
                    <NavLinks items={admin} />
                  </>
                ) : null}
              </nav>
              <div className="flex items-center justify-between gap-3 border-t border-white/10 px-4 py-3 md:mt-auto md:block">
                <div className="leading-tight">
                  <div className="text-ui font-semibold">{user.name}</div>
                  <div className="text-caption text-on-command/70">
                    {departmentName(user.departmentId)} · {LEVEL_LABEL[user.level]}
                  </div>
                </div>
                <form action={logout} className="md:mt-3">
                  <button type="submit" className="btn border border-on-command/25 bg-transparent text-on-command hover:bg-white/10">
                    Sign out
                  </button>
                </form>
              </div>
            </header>
          ) : null}
          <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">
            <div className="mx-auto max-w-6xl space-y-6">
              {model && !model.scenario.orchestratorOnline ? (
                <div role="alert" className="rounded-control bg-critical-tint px-4 py-3 text-ui font-semibold text-critical-ink">
                  Orchestrator offline: suggestions are not ranked. Work from the raw options.
                </div>
              ) : null}
              {children}
            </div>
          </main>
        </div>
      </body>
    </html>
  );
}
