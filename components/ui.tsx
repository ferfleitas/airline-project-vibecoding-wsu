import type { ReactNode } from "react";
import type { Severity, Verdict } from "@/lib/engine/types";
import type { DecisionStatus } from "@/lib/server/store";

const SEVERITY: Record<Severity, { label: string; cls: string }> = {
  critica: { label: "Crítica", cls: "bg-critical-tint text-critical-ink" },
  alta: { label: "Alta", cls: "bg-caution-tint text-caution-ink" },
  media: { label: "Media", cls: "bg-primary-tint text-primary" },
};

const VERDICT: Record<Verdict, { label: string; cls: string }> = {
  OK: { label: "OK", cls: "bg-success-tint text-success" },
  RIESGO: { label: "Riesgo", cls: "bg-caution-tint text-caution-ink" },
  NO_VIABLE: { label: "No viable", cls: "bg-critical-tint text-critical-ink" },
  DESCONOCIDO: { label: "Sin dato", cls: "bg-surface-raised text-muted" },
};

const STATUS: Record<DecisionStatus, { label: string; cls: string }> = {
  pendiente: { label: "Pendiente", cls: "bg-caution-tint text-caution-ink" },
  escalada: { label: "Escalada al gerente", cls: "bg-primary-tint text-primary-pressed" },
  aprobada: { label: "Aprobada", cls: "bg-success-tint text-success" },
  rechazada: { label: "Rechazada", cls: "bg-surface-raised text-muted" },
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  return <span className={`badge ${SEVERITY[severity].cls}`}>{SEVERITY[severity].label}</span>;
}

export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  return <span className={`badge ${VERDICT[verdict].cls}`}>{VERDICT[verdict].label}</span>;
}

export function StatusBadge({ status }: { status: DecisionStatus }) {
  return <span className={`badge ${STATUS[status].cls}`}>{STATUS[status].label}</span>;
}

type Tone = "neutral" | "primary" | "critical" | "success" | "caution";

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

export function Flash({ msg }: { msg?: string }) {
  if (!msg) return null;
  return (
    <div role="status" className="rounded-control bg-command px-4 py-3 text-ui text-on-command">
      {msg}
    </div>
  );
}

const STAT_TONE = {
  neutral: "text-ink",
  critical: "text-critical-ink",
  caution: "text-caution-ink",
  success: "text-success",
} as const;

export function Stat({ label, value, tone = "neutral" }: { label: string; value: ReactNode; tone?: keyof typeof STAT_TONE }) {
  return (
    <div className="card p-5">
      <div className="eyebrow">{label}</div>
      <div className={`mt-2 font-display text-headline-lg font-semibold ${STAT_TONE[tone]}`}>{value}</div>
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, children }: { eyebrow: string; title: string; description?: string; children?: ReactNode }) {
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="max-w-3xl">
        <div className="eyebrow">{eyebrow}</div>
        <h1 className="h1 mt-2">{title}</h1>
        {description ? <p className="lede mt-2">{description}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </header>
  );
}
