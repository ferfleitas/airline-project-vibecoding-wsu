"use client";

import { useEffect, useState } from "react";
import { scenarioTime } from "@/lib/engine/clock";

function fmt(d: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(d);
}

const weekday = (d: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: "America/Chicago", weekday: "short" }).format(d);

/** The scenario clock in UTC and Central time (the exercise is based at MCI), ticking every second. */
export function LiveClock({ startedAt }: { startedAt: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(scenarioTime(startedAt));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [startedAt]);
  return (
    <div
      className="hidden items-center gap-3 rounded-control bg-surface-raised px-3 py-1.5 font-mono text-caption text-ink lg:flex"
      aria-label="Scenario clock"
      title="Scenario clock: Wednesday 12:20 CDT when the scenario starts, then real time"
    >
      <span>
        <span className="text-muted">UTC </span>
        <span className="font-semibold tabular-nums">{now ? fmt(now, "UTC") : "--:--:--"}</span>
      </span>
      <span className="text-faint">•</span>
      <span>
        <span className="text-muted">{now ? weekday(now) : "---"} CT </span>
        <span className="font-semibold tabular-nums">{now ? fmt(now, "America/Chicago") : "--:--:--"}</span>
      </span>
    </div>
  );
}
