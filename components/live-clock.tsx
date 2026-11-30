"use client";

import { useEffect, useState } from "react";

function fmt(d: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(d);
}

/** UTC and Central time, ticking every second (the exercise is based at MCI). */
export function LiveClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="hidden items-center gap-3 rounded-control bg-surface-raised px-3 py-1.5 font-mono text-caption text-ink lg:flex" aria-label="Current time">
      <span>
        <span className="text-muted">UTC </span>
        <span className="font-semibold tabular-nums">{now ? fmt(now, "UTC") : "--:--:--"}</span>
      </span>
      <span className="text-faint">•</span>
      <span>
        <span className="text-muted">CT </span>
        <span className="font-semibold tabular-nums">{now ? fmt(now, "America/Chicago") : "--:--:--"}</span>
      </span>
    </div>
  );
}
