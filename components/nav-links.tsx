"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface NavItem {
  href: string;
  label: string;
  count?: number;
}

export function NavLinks({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <ul className="flex gap-1 md:flex-col">
      {items.map((item) => {
        const active = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(`${item.href}/`));
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center justify-between gap-2 whitespace-nowrap rounded-control px-3 py-2 text-ui transition-colors ${
                active ? "bg-white/15 font-semibold text-on-command" : "text-on-command/70 hover:bg-white/10 hover:text-on-command"
              }`}
            >
              {item.label}
              {item.count ? <span className="badge bg-action text-on-action">{item.count}</span> : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
