import Link from "next/link";
import { Icon } from "@/components/shell/icon";

export type Crumb = { label: string; href?: string };

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 font-mono text-[12px] text-muted">
      {items.map((item, index) => (
        <span key={`${index}-${item.label}`} className="flex items-center gap-1">
          {index > 0 ? <Icon name="chevron_right" className="text-[14px]" /> : null}
          {item.href ? (
            <Link href={item.href} className="hover:text-primary hover:underline">{item.label}</Link>
          ) : (
            <span aria-current="page" className="text-ink">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
