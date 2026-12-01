import type { ReactNode } from "react";

/** A small titled card for the right-hand column. */
export function SidePanel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="card">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-title text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
