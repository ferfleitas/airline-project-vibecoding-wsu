import Link from "next/link";
import { departmentName } from "@/lib/engine/catalog";
import type { DecisionView } from "@/lib/server/model";
import { StatusBadge, Tag } from "./ui";

/** One readable row per decision: what it is, what is recommended, who decides. */
export function SuggestionsTable({ decisions, empty = "No decisions here." }: { decisions: DecisionView[]; empty?: string }) {
  if (decisions.length === 0) return <p className="text-ui text-muted">{empty}</p>;
  return (
    <ul className="divide-y divide-hairline">
      {decisions.map((d) => {
        const pick = d.options.find((o) => o.id === d.recommendedOptionId)?.label;
        return (
          <li key={d.id} className="flex flex-wrap items-start justify-between gap-3 py-4 first:pt-0 last:pb-0">
            <div className="min-w-0 flex-1 basis-72">
              <Link href={`/suggestions/${d.id}`} className="text-ui font-semibold text-ink hover:text-primary">
                {d.title}
              </Link>
              <p className="mt-1 text-caption text-muted">{pick ? `Recommended: ${pick}` : "No recommendation"}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {d.lowConfidence && d.pending ? <Tag tone="caution" icon="alert">Low confidence</Tag> : null}
              <span className="text-caption text-muted">{d.escalation ? "Administrator" : departmentName(d.approver)}</span>
              <StatusBadge value={d.status} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
