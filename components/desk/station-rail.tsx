import { alternates } from "@/data/assumptions/alternates";
import { dashboardValue, type DeskSeed } from "@/lib/seed-types";

export function StationRail({ seed, denReturnLegal }: { seed: DeskSeed; denReturnLegal: boolean }) {
  const available = dashboardValue(seed, "Hotel rooms currently available");
  const required = dashboardValue(seed, "Estimated hotel rooms required");
  const shortfall = dashboardValue(seed, "Hotel room shortfall / surplus");
  const highRisk = dashboardValue(seed, "High-risk crews");
  const criticalCount = dashboardValue(seed, "Aircraft maintenance critical");
  const reservesReady = dashboardValue(seed, "Available/on-call reserve resources");
  const card = seed.a31.keynoteCard;
  const tierStations = new Set(seed.tiers.tier1.map((item) => item.station));

  return (
    <aside className="rounded-[20px] border border-hairline bg-canvas p-4" aria-label="Station context">
      <h2 className="text-[15px] font-semibold text-ink">Station</h2>
      <p className="mt-1 text-[13px] text-muted">This choice is not local. The rail is not a 67-flight optimizer.</p>
      <dl className="mt-3 space-y-3 text-sm">
        <div>
          <dt className="font-mono text-[11px] uppercase tracking-wide text-critical">Hotels</dt>
          <dd>{available} available versus about {required.toLocaleString("en-US")} required. Shortfall {Math.abs(shortfall).toLocaleString("en-US")}. {seed.station.hotelCount} MCI-area hotels. None is STL. The sheet&apos;s available rooms sum to {seed.station.hotelRoomsAvailableSum}.</dd>
        </div>
        <div>
          <dt className="font-mono text-[11px] uppercase tracking-wide text-critical">Crews</dt>
          <dd>Dashboard: {highRisk} high-risk crews. Sheet: {seed.station.highRiskCrews.map((crew) => crew.crewId).join(", ")}. C31 is on that list. Reserve sheet lists {seed.station.reserveRowCount}. Dashboard available/on-call: {reservesReady}.</dd>
        </div>
        <div>
          <dt className="font-mono text-[11px] uppercase tracking-wide text-critical">Maintenance-critical</dt>
          <dd>
            Dashboard: {criticalCount}. October 6 deadlines are marked.
            <ul className="mt-1 space-y-1">
              {seed.station.maintenanceCritical.map((tail) => (
                <li key={tail.aircraftId}>
                  {tail.aircraftId} {tail.deadline} {tail.recoveryPriority}
                  {tail.deadline.startsWith("10/06") ? " · Oct 6" : ""}
                </li>
              ))}
            </ul>
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[11px] uppercase tracking-wide text-critical">Tier 1 legend</dt>
          <dd>
            Cell text: {seed.tiers.tier1CellText.join(", ")}.
            <ul className="mt-1">
              {seed.tiers.tier1.map((tier) => (
                <li key={tier.cellText}>{tier.cellText}{tier.renamed ? ` read as ${tier.station}` : ""}</li>
              ))}
            </ul>
            <p className="mt-1">{seed.tiers.renameRule}</p>
            <p className="mt-1">Nearby fields not on the sheet: {card.nearbyAlternates.filter((code) => !tierStations.has(code)).join(", ")}.</p>
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[11px] uppercase tracking-wide text-critical">A31 downstream legs</dt>
          <dd>Schedule next stop: {seed.a31.scheduleRow.nextRaw}. Workbook next legs: {seed.a31.aircraftRow.nextLegs.join(" – ")}. Both stay.</dd>
        </div>
        <div>
          <dt className="font-mono text-[11px] uppercase tracking-wide text-critical">Reachability assumptions</dt>
          <dd>
            Default position: A31 is in the arrival phase, so only nearby fields fit inside {card.fuelFlexibilityMinutes} minutes. DEN is {denReturnLegal ? "unlocked by the human toggle" : "locked"}.
            <ul className="mt-1 space-y-1">
              {alternates.map((field) => (
                <li key={field.code}>
                  {field.code} {field.minutes} min assumption · {field.group}
                  {field.group === "nearby" ? " · inside 55" : denReturnLegal && field.code === "DEN" ? " · unlocked" : " · not reachable by default"}
                </li>
              ))}
            </ul>
          </dd>
        </div>
      </dl>
    </aside>
  );
}
