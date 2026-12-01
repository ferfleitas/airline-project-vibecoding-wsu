/**
 * The scenario clock: Wednesday 12:20 CDT when the scenario starts, then running in real time.
 * No data imports, so the browser can use it too.
 */

/** Wednesday 12:20 CDT. Only the weekday and the time are ever shown. */
const START_UTC = Date.UTC(2026, 9, 7, 17, 20);

/** The moment the scenario shows at `now`, for a scenario started (or restarted) at `startedAt`. */
export function scenarioTime(startedAt: string, now = Date.now()): Date {
  return new Date(START_UTC + Math.max(0, now - Date.parse(startedAt)));
}
