import { cn } from "@/lib/utils";

/**
 * The only vocabulary the backoffice uses for how real a capability is.
 * - runtime:     implemented and executed by this app
 * - declared:    written in the agent system definition, not executed
 * - planned:     a relationship or capability described but not wired
 * - simulated:   scenario, demo, or channel data that nothing real was sent for
 * - unavailable: telemetry the current runtime does not collect
 * - custom:      declared by an operator on this console, not executed
 */
export type Capability = "runtime" | "declared" | "planned" | "simulated" | "unavailable" | "custom";

const STYLE: Record<Capability, { label: string; className: string; dot: string }> = {
  runtime: { label: "Runtime", className: "bg-success-tint text-success", dot: "bg-success" },
  declared: { label: "Declared", className: "bg-surface-raised text-ink ring-1 ring-inset ring-hairline", dot: "bg-muted" },
  planned: { label: "Planned", className: "bg-primary-tint text-primary border border-dashed border-primary/40", dot: "bg-primary" },
  simulated: { label: "Simulated", className: "bg-caution-tint text-caution-ink", dot: "bg-caution-ink" },
  unavailable: { label: "Unavailable", className: "bg-critical-tint text-critical-ink", dot: "bg-critical-ink" },
  custom: { label: "Declared on console", className: "bg-surface-raised text-muted ring-1 ring-inset ring-hairline", dot: "bg-muted" },
};

export function StatusChip({ capability, label, className }: { capability: Capability; label?: string; className?: string }) {
  const style = STYLE[capability];
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide", style.className, className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", style.dot)} aria-hidden="true" />
      {label ?? style.label}
    </span>
  );
}

export function NotConfigured({ text = "Not configured in current runtime" }: { text?: string }) {
  return <span className="font-mono text-[12px] italic text-muted">{text}</span>;
}
