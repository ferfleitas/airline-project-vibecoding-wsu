import Link from "next/link";
import type { ReactNode } from "react";
import { NotConfigured, StatusChip, type Capability } from "@/components/backoffice/status-chip";
import type { BackofficeSnapshot } from "@/lib/backoffice-data";
import type { SettingsLogEntry } from "@/lib/console-settings";
import { mockAuditEvents, mockConfiguration, mockScenario } from "@/lib/mockups";

type AuditRow = {
  key: string;
  at: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
  capability: Capability;
  sourceLabel: string;
};

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

export function AuditLog({ localLog }: { localLog: SettingsLogEntry[] }) {
  const rows: AuditRow[] = [
    ...localLog.map((entry) => ({
      key: `local-${entry.id}`,
      at: entry.at,
      actor: "Console",
      action: "Local log entry",
      target: "Settings log",
      detail: entry.message,
      capability: "runtime" as const,
      sourceLabel: "Recorded locally",
    })),
    ...mockAuditEvents().map((event) => ({
      key: `mock-${event.id}`,
      at: event.at,
      actor: event.actor,
      action: event.action,
      target: event.target,
      detail: event.detail,
      capability: "simulated" as const,
      sourceLabel: "Simulated",
    })),
  ].sort((a, b) => (a.at < b.at ? 1 : -1));

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-[14px] border border-caution-ink/20 bg-caution-tint px-4 py-3 text-[13px] text-caution-ink">
        <p className="font-semibold">Not an audit trail of record.</p>
        <p className="mt-0.5 text-[12px] text-caution-ink/85">
          Entries marked Recorded locally come from the console settings log. Entries marked Simulated are example records. No actor identity is verified: there is no authentication or access control on this console.
        </p>
      </div>
      <div className="overflow-x-auto rounded-[16px] border border-hairline bg-canvas">
        <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
          <thead className="bg-surface text-[11px] font-semibold uppercase tracking-wider text-muted">
            <tr>
              <th className="px-3 py-2">Time</th>
              <th className="px-3 py-2">Actor</th>
              <th className="px-3 py-2">Action</th>
              <th className="px-3 py-2">Target</th>
              <th className="px-3 py-2">Detail</th>
              <th className="px-3 py-2">Source</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={6} className="px-3 py-6 text-center text-muted">No entries.</td></tr>
            ) : null}
            {rows.map((row) => (
              <tr key={row.key} className="border-t border-hairline align-top">
                <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[12px] text-muted">{formatTime(row.at)}</td>
                <td className="px-3 py-2.5 text-[12px]">{row.actor}</td>
                <td className="px-3 py-2.5 font-semibold text-ink">{row.action}</td>
                <td className="px-3 py-2.5 text-[12px]">{row.target}</td>
                <td className="px-3 py-2.5 text-[12px] text-muted">{row.detail}</td>
                <td className="px-3 py-2.5"><StatusChip capability={row.capability} label={row.sourceLabel} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-hairline py-2.5 last:border-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <dt className="text-[13px] font-semibold text-ink">{label}</dt>
      <dd className="text-[13px] text-muted">{children}</dd>
    </div>
  );
}

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 rounded-[16px] border border-hairline bg-canvas p-4">
      <div>
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        <p className="text-[12px] text-muted">{description}</p>
      </div>
      {children}
    </section>
  );
}

export function ConfigurationView({ snapshot }: { snapshot: BackofficeSnapshot }) {
  const config = mockConfiguration();
  const scenario = mockScenario();
  const runtimeSeats = snapshot.registry.filter((entry) => entry.kind === "seat").length;
  const customized = snapshot.registry.filter((entry) => entry.customized).length;

  return (
    <div className="flex flex-col gap-5">
      <Section title="System configuration" description="What can change how the system behaves, and what cannot.">
        <dl>
          <Row label="Agent profiles (name, role, rules)">
            <span className="flex flex-col items-end gap-1">
              <span>{customized} of {runtimeSeats} seats customized</span>
              <Link href="/agents" className="text-[12px] font-semibold text-primary hover:underline">Edit per agent</Link>
            </span>
          </Row>
          <Row label="Pause all agents">
            <span className="flex items-center gap-2">
              <StatusChip capability="runtime" label="Blocks decisions server-side" />
            </span>
          </Row>
          <Row label="Custom agent declarations">
            <span className="flex flex-col items-end gap-1">
              <span>{snapshot.registry.filter((entry) => entry.kind === "custom").length} declared. Never executed.</span>
              <Link href="/settings#agents" className="text-[12px] font-semibold text-primary hover:underline">Manage in Settings</Link>
            </span>
          </Row>
        </dl>
        <div className="mt-2">
          <p className="mb-2 font-mono text-[11px] uppercase tracking-wider text-muted">Not configured in current runtime</p>
          <ul className="flex flex-wrap gap-1.5">
            {config.runtimeNotConfigured.map((field) => (
              <li key={field} className="rounded-full bg-surface px-2.5 py-1 font-mono text-[11px] text-muted">{field}</li>
            ))}
          </ul>
        </div>
      </Section>

      <Section title="Scenario configuration" description="The snapshot the agents read. Changing it means changing the seed files, not this page.">
        <dl>
          <Row label="Seed version"><span className="font-mono">{snapshot.seed.manifest.seedVersion}</span></Row>
          <Row label="Active scenario"><span>{scenario.title} · {scenario.window}</span></Row>
          <Row label="Focus tail"><span className="font-mono">{scenario.focusTail}</span></Row>
          <Row label="Rules version"><span className="font-mono">{snapshot.orchestration.rulesVersion}</span></Row>
          <Row label="Agent system version"><span className="font-mono">{snapshot.orchestration.systemVersion}</span></Row>
          <Row label="Editable from this console"><NotConfigured text="Read-only. Edit data/seed files." /></Row>
        </dl>
      </Section>

      <Section title="Governance" description="Access and publishing controls. None are in the current runtime.">
        <dl>
          <Row label="Authentication"><StatusChip capability="unavailable" label="Not configured" /></Row>
          <Row label="Role-based access"><StatusChip capability="unavailable" label="Unavailable" /></Row>
          <Row label="Publishing agent revisions"><StatusChip capability="unavailable" label="Unavailable" /></Row>
          <Row label="Who can pause agents or record decisions"><span className="text-muted">Anyone who can reach this console</span></Row>
        </dl>
      </Section>

      <p className="text-[12px] text-muted">
        UI preferences (theme and appearance) are in <Link href="/settings" className="font-semibold text-primary hover:underline">Settings</Link>.
      </p>
    </div>
  );
}
