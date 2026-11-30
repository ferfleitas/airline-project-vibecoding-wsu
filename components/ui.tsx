import type { ReactNode } from "react";
import { Icon, type IconName } from "./icons";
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
    <section className="overflow-hidden rounded-card bg-command p-6 text-on-command md:p-8">
      <div className="relative">
        <span className="inline-flex items-center gap-1.5 rounded-pill bg-on-command/15 px-2.5 py-0.5 text-caption font-semibold uppercase tracking-wider text-on-command">
          <Icon name="alert" className="h-3 w-3" /> Disruption mode
        </span>
        <div className="eyebrow mt-3 !text-on-command/70">{eyebrow}</div>
        <h1 className="mt-1 font-display text-headline-lg font-semibold tracking-tight md:text-headline-xl">{title}</h1>
        {description ? <p className="mt-3 max-w-3xl text-ui text-on-command/80">{description}</p> : null}
        {children ? <div className="no-print mt-5 flex flex-wrap items-center gap-3">{children}</div> : null}
      </div>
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
const STAT_BAR = { neutral: "bg-primary", critical: "bg-critical", caution: "bg-caution-ink", success: "bg-success" } as const;

export function Stat({
  label,
  value,
  tone = "neutral",
  icon,
  hint,
  progress,
}: {
  label: string;
  value: ReactNode;
  tone?: keyof typeof STAT_TONE;
  icon?: IconName;
  hint?: ReactNode;
  /** 0 to 1, shown as a bar under the value. */
  progress?: number;
}) {
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="eyebrow">{label}</div>
        {icon ? <Icon name={icon} className={`h-5 w-5 ${STAT_TONE[tone]}`} /> : null}
      </div>
      <div className={`mt-2 font-display text-headline-lg font-semibold ${STAT_TONE[tone]}`}>{value}</div>
      {hint ? <div className="mt-1 text-caption text-muted">{hint}</div> : null}
      {progress !== undefined ? (
        <div className="mt-3 h-1.5 overflow-hidden rounded-pill bg-surface-raised" role="presentation">
          <div className={`h-full rounded-pill ${STAT_BAR[tone]}`} style={{ width: `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%` }} />
        </div>
      ) : null}
    </div>
  );
}

/** Empty state with an icon, used instead of a bare "nothing here" line. */
export function Empty({ icon = "check", children }: { icon?: IconName; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-control bg-surface px-4 py-8 text-center text-ui text-muted">
      <Icon name={icon} className="h-6 w-6 text-success" />
      {children}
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
