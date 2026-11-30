import type { ReactNode } from "react";
import type { AgentStatus, Severity, Verdict } from "@/lib/engine/types";
import type { AppStatus } from "@/lib/engine/status";
import type { DecisionStatus } from "@/lib/server/model";

export type Tone = "neutral" | "primary" | "critical" | "success" | "caution";

const TONES: Record<Tone, string> = {
  neutral: "bg-surface-raised text-body",
  primary: "bg-primary-tint text-primary",
  critical: "bg-critical-tint text-critical-ink",
  success: "bg-success-tint text-success",
  caution: "bg-caution-tint text-caution-ink",
};

export function Tag({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
  return <span className={`badge ${TONES[tone]}`}>{children}</span>;
}

function badge<K extends string>(map: Record<K, [string, Tone]>) {
  return function Badge({ value }: { value: K }) {
    const [label, tone] = map[value];
    return <Tag tone={tone}>{label}</Tag>;
  };
}

export const SeverityBadge = badge<Severity>({
  critical: ["Critical", "critical"],
  high: ["High", "caution"],
  medium: ["Medium", "primary"],
});

export const VerdictBadge = badge<Verdict>({
  ok: ["OK", "success"],
  risk: ["Risk", "caution"],
  not_viable: ["Not viable", "critical"],
  unknown: ["Unknown", "neutral"],
});

export const StatusBadge = badge<DecisionStatus>({
  pending: ["Pending", "caution"],
  escalated: ["Escalated", "primary"],
  accepted: ["Accepted", "success"],
  rejected: ["Rejected", "neutral"],
  needs_review: ["Needs re-review", "critical"],
});

export const AgentStatusBadge = badge<AgentStatus>({
  online: ["● Online", "success"],
  degraded: ["▲ Degraded", "caution"],
  offline: ["■ Offline", "critical"],
  disabled: ["○ Disabled", "neutral"],
});

export const AppStatusBadge = badge<AppStatus>({
  connected: ["● Connected", "success"],
  stale: ["▲ Stale data", "caution"],
  down: ["■ Down", "critical"],
  disabled: ["○ Disabled", "neutral"],
});

export function Panel({ id, title, action, children }: { id?: string; title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="card scroll-mt-24">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="h2">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Hero({ eyebrow, title, description, children }: { eyebrow: string; title: string; description?: string; children?: ReactNode }) {
  return (
    <section className="rounded-banner bg-command p-6 text-on-command md:p-8">
      <div className="eyebrow !text-on-command/70">{eyebrow}</div>
      <h1 className="mt-2 font-display text-headline-lg font-semibold md:text-headline-xl">{title}</h1>
      {description ? <p className="mt-3 max-w-3xl text-ui text-on-command/80">{description}</p> : null}
      {children ? <div className="no-print mt-5 flex flex-wrap items-center gap-3">{children}</div> : null}
    </section>
  );
}

export type PageQuery = Promise<{ msg?: string; error?: string }>;

export function Flash({ query }: { query: { msg?: string; error?: string } }) {
  if (!query.msg) return null;
  return (
    <div role="status" className={`rounded-control px-4 py-3 text-ui ${query.error ? "bg-critical-tint text-critical-ink" : "bg-success-tint text-success"}`}>
      {query.msg}
    </div>
  );
}

const STAT_TONE = { neutral: "text-ink", critical: "text-critical-ink", caution: "text-caution-ink", success: "text-success" } as const;

export function Stat({ label, value, tone = "neutral" }: { label: string; value: ReactNode; tone?: keyof typeof STAT_TONE }) {
  return (
    <div className="card p-5">
      <div className="eyebrow">{label}</div>
      <div className={`mt-2 font-display text-headline-lg font-semibold ${STAT_TONE[tone]}`}>{value}</div>
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-ui font-medium text-ink">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-caption text-muted">{hint}</span> : null}
    </label>
  );
}

export function Check({ name, label, defaultChecked, disabled }: { name: string; label: string; defaultChecked?: boolean; disabled?: boolean }) {
  return (
    <label className={`flex items-center gap-2 text-ui ${disabled ? "text-muted" : "text-body"}`}>
      <input type="checkbox" name={name} defaultChecked={defaultChecked} disabled={disabled} className="h-4 w-4 accent-primary" />
      {label}
    </label>
  );
}

export const when = (iso: string) => iso.replace("T", " ").slice(0, 16);
