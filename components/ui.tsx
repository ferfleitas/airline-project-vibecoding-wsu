import type { ReactNode } from "react";
import { Icon, type IconName } from "./icons";
import type { AgentStatus, Severity, Verdict } from "@/lib/engine/types";
import type { AppStatus } from "@/lib/engine/status";
import type { DecisionStatus } from "@/lib/server/model";
import { PRIORITY_LABEL } from "@/lib/engine/alerts";
import type { Priority } from "@/lib/engine/types";

export type Tone = "neutral" | "primary" | "critical" | "success" | "caution";

const TONES: Record<Tone, string> = {
  neutral: "bg-surface-raised text-body",
  primary: "bg-primary-tint text-primary",
  critical: "bg-critical-tint text-critical-ink",
  success: "bg-success-tint text-success",
  caution: "bg-caution-tint text-caution-ink",
};

export function Tag({ children, tone = "neutral", icon }: { children: ReactNode; tone?: Tone; icon?: IconName }) {
  return (
    <span className={`badge ${TONES[tone]}`}>
      {icon ? <Icon name={icon} className="h-3 w-3" /> : null}
      {children}
    </span>
  );
}

function badge<K extends string>(map: Record<K, [string, Tone, IconName?]>) {
  return function Badge({ value }: { value: K }) {
    const [label, tone, icon] = map[value];
    return (
      <Tag tone={tone} icon={icon}>
        {label}
      </Tag>
    );
  };
}

export const SeverityBadge = badge<Severity>({
  critical: ["Critical", "critical", "alert"],
  high: ["High", "caution", "alert"],
  medium: ["Medium", "primary", "info"],
});

const LEVEL: Record<Priority, { icon: IconName; style: string }> = {
  P0: { icon: "blocked", style: "border-critical bg-critical text-white" },
  P1: { icon: "alert", style: "border-caution-ink/30 bg-caution-tint text-caution-ink" },
  P2: { icon: "clock", style: "border-primary/30 bg-primary-tint text-primary" },
  P3: { icon: "info", style: "border-hairline bg-surface-raised text-body" },
};

export function LevelBadge({ priority }: { priority: Priority }) {
  return (
    <span className={`badge border ${LEVEL[priority].style}`}>
      <Icon name={LEVEL[priority].icon} className="h-3 w-3" />
      {PRIORITY_LABEL[priority]}
    </span>
  );
}

/** The four verdicts. Unknown is grey and dashed, so it can never be read as OK. */
export const VERDICT: Record<Verdict, { label: string; icon: IconName; style: string }> = {
  ok: { label: "OK", icon: "check", style: "border-success/30 bg-success-tint text-success" },
  risk: { label: "Risk", icon: "alert", style: "border-caution-ink/30 bg-caution-tint text-caution-ink" },
  unknown: { label: "Unknown", icon: "question", style: "border-dashed border-muted/60 bg-surface-raised text-body" },
  not_viable: { label: "Not viable", icon: "blocked", style: "border-critical/40 bg-critical-tint text-critical-ink" },
};

export function VerdictBadge({ value }: { value: Verdict }) {
  const v = VERDICT[value];
  return (
    <span className={`badge border ${v.style}`}>
      <Icon name={v.icon} className="h-3 w-3" />
      {v.label}
    </span>
  );
}

export const StatusBadge = badge<DecisionStatus>({
  pending: ["Open", "caution", "clock"],
  escalated: ["Escalated", "primary", "arrowUp"],
  accepted: ["Accepted", "success", "check"],
  rejected: ["Rejected", "neutral", "x"],
  needs_review: ["Needs re-review", "critical", "history"],
});

export const AgentStatusBadge = badge<AgentStatus>({
  online: ["Online", "success", "check"],
  degraded: ["Degraded", "caution", "alert"],
  offline: ["Offline", "critical", "blocked"],
  disabled: ["Disabled", "neutral", "minus"],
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

/** Page header: quiet, so the content below carries the attention. */
export function Hero({ eyebrow, title, description, children }: { eyebrow: string; title: string; description?: string; children?: ReactNode }) {
  return (
    <header>
      <div className="eyebrow">{eyebrow}</div>
      <h1 className="h1 mt-1">{title}</h1>
      {description ? <p className="mt-2 max-w-2xl text-ui text-muted">{description}</p> : null}
      {children ? <div className="no-print mt-4 flex flex-wrap items-center gap-3">{children}</div> : null}
    </header>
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
