import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { NavLinks } from "@/components/nav-links";
import { canAccess, getCurrentUser, homeFor } from "@/lib/server/auth";
import { loadModel, notificationsFor } from "@/lib/server/model";
import type { Role } from "@/lib/engine/types";
import { logout } from "./actions";

export const metadata: Metadata = {
  title: "Ops Console · Ground stop MCI",
  description: "Decisiones, avisos y reportes del ground stop en MCI.",
};

const NAV: { href: string; label: string; roles: Role[] }[] = [
  { href: "/gerente", label: "Gerente", roles: ["admin"] },
  { href: "/poo", label: "POO", roles: ["poo"] },
  { href: "/mantenimiento", label: "Mantenimiento", roles: ["maintenance"] },
  { href: "/agentes", label: "Agentes", roles: ["poo"] },
  { href: "/reporte", label: "Reporte", roles: ["poo", "maintenance"] },
];

const ROLE_NAME: Record<Role, string> = { admin: "Gerente", poo: "POO", maintenance: "Mantenimiento" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  const unread = user ? notificationsFor(loadModel(), user).filter((n) => !n.read).length : 0;

  return (
    <html lang="es">
      <body className="min-h-screen antialiased">
        {user ? (
          <header className="no-print sticky top-0 z-20 bg-command text-on-command">
            <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-6">
              <div className="flex min-w-0 items-center gap-6">
                <a href={homeFor(user.role)} className="flex items-center gap-2.5">
                  <span className="grid h-7 w-7 place-items-center rounded-control bg-action font-display text-caption font-semibold text-on-action">OC</span>
                  <span className="font-display text-title font-semibold">Ops Console</span>
                </a>
                <NavLinks items={NAV.filter((i) => canAccess(user.role, i.roles)).map(({ href, label }) => ({ href, label }))} />
              </div>
              <div className="flex items-center gap-4">
                <a href={`${homeFor(user.role)}#avisos`} className="badge bg-action text-on-action">
                  {unread} {unread === 1 ? "aviso" : "avisos"}
                </a>
                <div className="hidden text-right leading-tight sm:block">
                  <div className="text-ui font-semibold">{user.name}</div>
                  <div className="text-caption text-on-command/70">{ROLE_NAME[user.role]}</div>
                </div>
                <form action={logout}>
                  <button type="submit" className="btn border border-on-command/25 bg-transparent text-on-command hover:bg-white/10">
                    Salir
                  </button>
                </form>
              </div>
            </div>
          </header>
        ) : null}
        <main className="mx-auto max-w-7xl px-6 py-8">{children}</main>
      </body>
    </html>
  );
}
