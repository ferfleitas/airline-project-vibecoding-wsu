import Link from "next/link";
import { agentName } from "@/lib/engine/catalog";
import type { DecisionView } from "@/lib/server/model";
import { Icon } from "./icons";
import { Empty, Tag } from "./ui";

/** Decisions that wait for the signed-in person: one card each, with the agent's pick and a way in. */
export function DecisionList({ decisions, empty }: { decisions: DecisionView[]; empty: string }) {
  if (decisions.length === 0) return <Empty>{empty}</Empty>;
  return (
    <ul className="space-y-3">
      {decisions.map((d, i) => {
        const pick = d.options.find((o) => o.id === d.recommendedOptionId);
        return (
          <li key={d.id} className="card flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 flex-1 basis-72">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-title text-ink">{d.title}</h3>
                {d.status === "needs_review" ? <Tag tone="critical" icon="history">Look again</Tag> : d.escalation ? <Tag tone="primary" icon="arrowUp">Escalated</Tag> : null}
              </div>
              <p className="mt-1.5 text-ui text-body">
                {pick ? (
                  <>
                    {agentName(d.agentId)} recommends: <span className="font-semibold text-ink">{pick.label}</span>
                  </>
                ) : (
                  "No recommendation: a person chooses."
                )}
              </p>
              {d.lowConfidence || d.deadline ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {d.lowConfidence ? <Tag tone="caution" icon="alert">Low confidence {d.confidence.toFixed(2)}</Tag> : null}
                  {d.deadline ? (
                    <span className={`flex items-center gap-1.5 text-caption font-semibold ${d.deadlinePassed ? "text-critical-ink" : "text-caution-ink"}`}>
                      <Icon name="clock" className="h-3.5 w-3.5" />
                      {d.deadline}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
            <Link href={`/suggestions/${d.id}`} className={i === 0 ? "btn-primary" : "btn-secondary"} aria-label={`Review: ${d.title}`}>
              Review
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
