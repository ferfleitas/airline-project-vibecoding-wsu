"use client";

import { useEffect, useState } from "react";
import { scenarioTime } from "@/lib/engine/clock";

const format = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Chicago", weekday: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });

/** The scenario clock in Central time (the exercise is based at MCI), ticking every second. */
export function LiveClock({ startedAt }: { startedAt: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(scenarioTime(startedAt));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [startedAt]);
  return (
    <span className="flex items-baseline gap-2" title="Scenario clock: Wednesday 12:20 CDT when the scenario starts, then real time">
      <span className="eyebrow hidden lg:inline">Scenario clock</span>
      <span className="text-ui font-semibold text-ink">{now ? `${format.format(now).replace(",", "")} CDT` : "--:--:--"}</span>
    </span>
  );
}
