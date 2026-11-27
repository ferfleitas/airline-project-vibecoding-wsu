"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type TabSpec = { id: string; label: string; content: ReactNode };

export function Tabs({ tabs, initial }: { tabs: TabSpec[]; initial?: string }) {
  const [active, setActive] = useState(initial ?? tabs[0]?.id ?? "");
  const current = tabs.find((tab) => tab.id === active) ?? tabs[0];
  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="Agent sections" className="flex flex-wrap gap-1 border-b border-hairline">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            role="tab"
            type="button"
            aria-selected={tab.id === current?.id}
            aria-controls={`panel-${tab.id}`}
            onClick={() => setActive(tab.id)}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-[13px] font-semibold",
              tab.id === current?.id ? "border-primary text-primary" : "border-transparent text-muted hover:text-ink",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${current?.id}`} aria-labelledby={`tab-${current?.id}`}>
        {current?.content}
      </div>
    </div>
  );
}
