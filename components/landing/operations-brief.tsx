import { ControlStrip } from "@/components/backoffice/overview/control-strip";
import type { RegistryEntry } from "@/lib/agent-registry";
import type { ReactNode } from "react";
import Link from "next/link";
import { ConsoleShell } from "@/components/shell/console-shell";
import { Icon } from "@/components/shell/icon";
import { AuthorityBadge } from "@/components/ui/autonomy-badge";
import type { AgentReport } from "@/lib/contract";
import type { Orchestration } from "@/lib/orchestrate";
import { openConflicts } from "@/lib/open-conflicts";
import { dashboardValue, type DeskSeed } from "@/lib/seed-types";

const ICONS: Record<string, string> = {
  "weather-atc": "cloud",
  dispatch: "route",
  crew: "badge",
  passenger: "airline_seat_recline_normal",
  maintenance: "build",
};

const GENERAL_JOB: Record<string, string> = {
  "weather-atc": "Publishes the ground stop and the reopening pictures. Does not choose a flight.",
  dispatch: "Treats fuel and the alternate as constraints. Does not pick a destination.",
  crew: "Can block a plan that would break a duty limit. Does not extend a clock.",
  passenger: "Ranks care across the bank. Does not outrank a hard block.",
  maintenance: "Can block an aircraft outside its maintenance window. Does not vote a destination.",
};

export function OperationsBrief({ seed, reports, orchestration, registry }: { seed: DeskSeed; reports: AgentReport[]; orchestration: Orchestration; registry: RegistryEntry[] }) {
  const booked = dashboardValue(seed, "Total booked passengers");
  const hotelsAvailable = dashboardValue(seed, "Hotel rooms currently available");
  const hotelsRequired = dashboardValue(seed, "Estimated hotel rooms required");
  const shortfall = dashboardValue(seed, "Hotel room shortfall / surplus");
  const highRisk = dashboardValue(seed, "High-risk crews");
  const criticalCount = dashboardValue(seed, "Aircraft maintenance critical");
  const conflicts = openConflicts(seed);

  return (
    <ConsoleShell active="overview" approvals={conflicts.length} inspector={<OverviewInspector conflictCount={conflicts.length} />}>
      <div className="mx-auto flex w-full max-w-[1720px] flex-col gap-5 p-4 lg:p-6">
        <ControlStrip registry={registry} orchestration={orchestration} reportCount={reports.length} />
        <section className="relative overflow-hidden rounded-[28px] bg-command p-6 text-on-command shadow-xl lg:p-8">
          <div className="pointer-events-none absolute bottom-0 right-0 top-0 flex w-1/2 items-center justify-end overflow-hidden opacity-[0.07]">
            <svg className="translate-x-16 text-on-command" fill="none" height="320" viewBox="0 0 640 320" width="640">
              <circle cx="320" cy="160" r="140" stroke="currentColor" strokeDasharray="4 8" strokeWidth="1.5" />
              <circle cx="320" cy="160" r="90" stroke="currentColor" strokeWidth="1.5" />
              <line stroke="currentColor" strokeDasharray="6 6" strokeWidth="1.5" x1="0" x2="640" y1="160" y2="160" />
              <line stroke="currentColor" strokeDasharray="6 6" strokeWidth="1.5" x1="320" x2="320" y1="0" y2="320" />
              <path d="M180 80L320 160L460 240" stroke="currentColor" strokeWidth="2" />
            </svg>
          </div>
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-on-command/75">
              <div className="flex items-center gap-2">
                <span className="inline-block h-2 w-2 rounded-full bg-critical" />
                <span className="font-semibold text-critical-tint">MCI ground stop</span>
                <span className="text-white/30">·</span>
                <span>Synthetic classroom data</span>
              </div>
              <span>Rules {orchestration.rulesVersion} · Agent system {orchestration.systemVersion}</span>
            </div>
            <div className="max-w-4xl">
              <h1 className="text-[26px] font-semibold tracking-tight text-on-command sm:text-[32px]">Disruption command · MCI ground stop</h1>
              <p className="mt-1 max-w-3xl text-[15px] leading-relaxed text-on-command/80">
                Wednesday 12:20. No Southwest aircraft may depart toward MCI. The bank, the hotels, the crews, and the maintenance load are the operation. Open conflicts, including any tail the sources disagree on, sit in Approvals.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-[12px]">
                <span className="text-faint">Hub</span>
                <span className="font-mono font-semibold">MCI</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-[12px]">
                <span className="text-faint">Window</span>
                <span className="font-semibold">Wednesday 12:20</span>
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-critical/30 bg-critical/20 px-3 py-1.5 text-[12px] text-critical-tint">
                <span className="h-1.5 w-1.5 rounded-full bg-critical" />
                Active ground stop
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-[12px]">
                <span className="text-faint">Autonomy</span>
                <span className="font-semibold">Agents recommend. People approve.</span>
              </span>
              <span className="font-mono text-[12px] text-faint xl:ml-auto">{conflicts.length} open conflicts</span>
            </div>
          </div>
        </section>

        <section className="relative z-20 grid grid-cols-1 gap-3 md:grid-cols-2 xl:-mt-10 xl:grid-cols-4">
          {reports.filter((report) => report.identity.id !== "passenger").slice(0, 3).map((report) => (
            <HeroCard
              key={report.identity.id}
              icon={ICONS[report.identity.id] ?? "smart_toy"}
              tone={report.authority === "hard_block" ? "critical" : "primary"}
              kicker={report.identity.role}
              title={report.identity.name}
              body={GENERAL_JOB[report.identity.id] ?? report.identity.role}
              foot={report.identity.role}
              badge={<AuthorityBadge authority={report.authority} />}
            />
          ))}
          <article className="flex flex-col justify-between rounded-[20px] border border-hairline bg-canvas p-3 shadow-card">
            <div className="flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-critical-tint text-critical-ink">
                    <Icon name="fact_check" className="text-[18px]" />
                  </div>
                  <div>
                    <div className="font-mono text-[11px] font-semibold text-muted">Approvals</div>
                    <div className="text-[15px] font-semibold text-ink">{conflicts.length} open conflicts</div>
                  </div>
                </div>
              </div>
              <p className="text-[13px] leading-snug">The ground stop, the hotel shortfall, the high-risk crews, the maintenance-critical tails, and every place the source files disagree.</p>
            </div>
            <div className="mt-3 border-t border-hairline/60 pt-3">
              <Link href="/desk" className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-full bg-action text-[13px] font-semibold text-on-action hover:bg-action-pressed">
                <Icon name="arrow_forward" className="text-[16px]" />
                Review conflicts
              </Link>
            </div>
          </article>
        </section>

        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Metric label="Agents" value={String(reports.length)} unit="one snapshot" note="No agent calls another" />
          <Metric label="Booked passengers" value={booked.toLocaleString("en-US")} unit="on the dashboard" note="Booked passengers, not capacity" />
          <Metric label="Hotel rooms" value={hotelsAvailable.toLocaleString("en-US")} unit={`of ${hotelsRequired.toLocaleString("en-US")} required`} note={`Shortfall ${Math.abs(shortfall).toLocaleString("en-US")}`} />
          <Metric label="Maintenance-critical" value={String(criticalCount)} unit="aircraft" note={`${highRisk} high-risk crews`} />
        </section>

        <section id="agents" className="scroll-mt-16 overflow-hidden rounded-[20px] border border-hairline bg-canvas shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-hairline px-4 pt-4">
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/agents" className="border-b-2 border-primary pb-3 text-[15px] font-semibold text-primary">Agents</Link>
              <Link href="/airport" className="pb-3 text-[15px] font-medium text-muted">Airport</Link>
              <Link href="/desk" className="pb-3 text-[15px] font-medium text-muted">Decision Room</Link>
            </div>
            <p className="pb-3 font-mono text-[11px] text-muted">Seed {seed.manifest.seedVersion}</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-hairline bg-surface/60 text-[12px] font-semibold text-muted">
                  <th className="px-4 py-2.5">Agent</th>
                  <th className="px-4 py-2.5">Authority</th>
                  <th className="px-4 py-2.5">Job on this disruption</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {reports.map((report) => (
                  <tr key={report.identity.id} className="hover:bg-primary-tint/40">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink">{report.identity.name}</div>
                      <div className="text-[12px] text-muted">{report.identity.role}</div>
                    </td>
                    <td className="px-4 py-3"><AuthorityBadge authority={report.authority} /></td>
                    <td className="px-4 py-3 text-on-surface">{GENERAL_JOB[report.identity.id] ?? report.identity.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

      </div>
    </ConsoleShell>
  );
}

function HeroCard({
  icon,
  tone,
  kicker,
  title,
  body,
  foot,
  badge,
}: {
  icon: string;
  tone: "critical" | "primary";
  kicker: string;
  title: string;
  body: string;
  foot: string;
  badge?: ReactNode;
}) {
  const iconClass = tone === "critical" ? "bg-critical-tint text-critical-ink" : "bg-primary-tint text-primary";
  return (
    <article className="flex flex-col justify-between rounded-[20px] border border-hairline bg-canvas p-3 shadow-card">
      <div className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className={`flex h-7 w-7 items-center justify-center rounded-lg ${iconClass}`}>
              <Icon name={icon} className="text-[18px]" />
            </div>
            <div>
              <div className="font-mono text-[11px] font-semibold text-muted">{kicker}</div>
              <div className="text-[15px] font-semibold text-ink">{title}</div>
            </div>
          </div>
          {badge}
        </div>
        <p className="text-[13px] leading-snug">{body}</p>
      </div>
      <div className="mt-3 border-t border-hairline/60 pt-3 font-mono text-[11px] text-muted">{foot}</div>
    </article>
  );
}

function Metric({ label, value, unit, note }: { label: string; value: string; unit: string; note: string }) {
  return (
    <article className="flex flex-col gap-1.5 rounded-[20px] border border-hairline bg-canvas p-3">
      <span className="text-[12px] font-medium text-muted">{label}</span>
      <div className="flex items-baseline gap-2">
        <span className="font-mono text-[24px] font-semibold tracking-tight text-ink">{value}</span>
      </div>
      <span className="text-[12px] text-muted">{unit}</span>
      <span className="truncate text-[12px] text-muted">{note}</span>
    </article>
  );
}

function OverviewInspector({ conflictCount }: { conflictCount: number }) {
  return (
    <div className="flex flex-col gap-3 text-[13px]">
      <div className="flex flex-col gap-2 rounded-[16px] bg-command p-3 text-on-command">
        <div className="flex items-center justify-between">
          <span className="font-mono font-bold">MCI</span>
          <span className="rounded-full bg-critical-tint px-2 py-0.5 text-[10px] font-bold text-critical-ink">GROUND STOP</span>
        </div>
        <p className="text-[12px] text-on-command/75">Wednesday 12:20. {conflictCount} conflicts are open in Approvals.</p>
      </div>
      <p className="text-[12px] text-muted">The overview does not pick a flight. A disagreement between the schedule, the workbook, and the keynote shows up as a conflict, next to the hotel, crew, and maintenance items.</p>
      <Link href="/desk" className="inline-flex h-9 items-center justify-center rounded-full bg-action text-[13px] font-semibold text-on-action">Open approvals</Link>
    </div>
  );
}
