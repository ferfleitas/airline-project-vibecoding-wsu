import Link from "next/link";
import { agentName } from "@/lib/engine/catalog";
import type { DecisionView } from "@/lib/server/model";
import { Empty, Tag } from "./ui";

/** Decisions that wait for the signed-in person: one clear card each, with the agent's pick and a Review button. */
export function DecisionList({ decisions, empty }: { decisions: DecisionView[]; empty: string }) {
  if (decisions.length === 0) return <Empty>{empty}</Empty>;
  return (
    <ul className="space-y-3">
      {decisions.map((d) => {
        const pick = d.options.find((o) => o.id === d.recommendedOptionId);
        return (
          <li key={d.id} className="card flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-title text-ink">{d.title}</span>
                {d.status === "needs_review" ? <Tag tone="critical">Look again</Tag> : d.escalation ? <Tag tone="primary">Escalated</Tag> : null}
              </div>
              <p className="mt-1 text-caption text-muted">{d.subject}</p>
              <p className="mt-2 text-ui text-body">
                {agentName(d.agentId)} suggests: <span className="font-semibold text-ink">{pick?.label ?? "no recommendation yet"}</span>
              </p>
              {d.lowConfidence ? (
                <p className="mt-1">
                  <Tag tone="caution">Low confidence {d.confidence.toFixed(2)}: verify first</Tag>
                </p>
              ) : null}
              {d.deadline ? <p className={`mt-1 text-caption font-semibold ${d.deadlinePassed ? "text-critical-ink" : "text-caution-ink"}`}>{d.deadline}</p> : null}
            </div>
            <Link href={`/suggestions/${d.id}`} className="btn-primary">
              Review
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
