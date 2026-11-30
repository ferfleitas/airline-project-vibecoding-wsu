"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLinks({ items }: { items: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-wrap items-center gap-1">
      {items.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-control px-3 py-1.5 text-ui transition-colors ${
              active ? "bg-white/15 font-semibold text-on-command" : "text-on-command/70 hover:bg-white/10 hover:text-on-command"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
