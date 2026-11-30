"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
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
              className={`flex items-center gap-2.5 whitespace-nowrap rounded-pill px-3.5 py-2 text-ui transition-colors ${
                active ? "bg-primary-tint font-semibold text-primary" : "text-muted hover:bg-surface-raised hover:text-ink"
              }`}
            >
              <Icon name={item.icon} />
              <span className="flex-1">{item.label}</span>
              {item.count ? (
                <span className={`rounded-pill px-1.5 text-caption font-semibold ${"bg-critical-tint text-critical-ink"}`}>{item.count}</span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
