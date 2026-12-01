"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** Time left to a decision deadline, counted from the scenario start. Refreshes the page once when it passes. */
export function Countdown({ startedAt, minutes, closed = false }: { startedAt: string; minutes: number; closed?: boolean }) {
  const router = useRouter();
  const [left, setLeft] = useState<number | null>(null);
  const wasRunning = useRef(false);

  useEffect(() => {
    if (closed) return;
    const tick = () => {
      const seconds = Math.ceil((Date.parse(startedAt) + minutes * 60_000 - Date.now()) / 1000);
      setLeft(seconds);
      if (seconds > 0) wasRunning.current = true;
      else if (wasRunning.current) {
        wasRunning.current = false;
        router.refresh();
      }
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [startedAt, minutes, closed, router]);

  const passed = left !== null && left <= 0;
  const urgent = left !== null && left <= 5 * 60;
  const text = closed ? "Closed" : left === null ? "--:--" : passed ? "Passed" : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return (
    <span className="flex items-baseline gap-2">
      <span role="timer" className={`text-headline-xl font-semibold ${closed ? "text-ink" : urgent ? "text-critical-ink" : "text-caution-ink"}`}>
        {text}
      </span>
      {!closed && !passed ? <span className="text-caption text-muted">min left</span> : null}
    </span>
  );
}
