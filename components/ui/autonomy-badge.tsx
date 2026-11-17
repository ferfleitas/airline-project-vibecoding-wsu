import { AUTHORITY_LABEL, type Authority } from "@/lib/contract";
import type { RegulatoryState } from "@/lib/regulatory-engine";
import { cn } from "@/lib/utils";

const authorityStyles: Record<Authority, string> = {
  event_producer: "bg-caution-tint text-caution-ink",
  hard_block: "bg-critical-tint text-critical-ink",
  soft_recommend: "bg-primary-tint text-primary",
  coordinates: "bg-surface-raised text-ink",
  human_decides: "bg-action text-on-action",
};

const stateStyles: Record<RegulatoryState, string> = {
  COMPLIANT: "bg-success-tint text-success",
  AT_RISK: "bg-caution-tint text-caution-ink",
  NONCOMPLIANT: "bg-critical-tint text-critical-ink",
  UNKNOWN: "bg-caution-tint text-caution-ink",
  HUMAN_REVIEW_REQUIRED: "bg-primary-tint text-primary",
};

export function AuthorityBadge({ authority, label }: { authority: Authority; label?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide", authorityStyles[authority])}>
      {label ?? AUTHORITY_LABEL[authority]}
    </span>
  );
}

export function RegulatoryBadge({ state }: { state: RegulatoryState }) {
  const label = state === "HUMAN_REVIEW_REQUIRED" ? "Human review" : state;
  return (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide", stateStyles[state])}>
      {label}
    </span>
  );
}
