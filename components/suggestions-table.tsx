import Link from "next/link";
import { agentName, departmentName } from "@/lib/engine/catalog";
import type { DecisionView } from "@/lib/server/model";
import { StatusBadge } from "./ui";

export function SuggestionsTable({ decisions, empty = "No suggestions here." }: { decisions: DecisionView[]; empty?: string }) {
  if (decisions.length === 0) return <p className="text-ui text-muted">{empty}</p>;
  return (
    <div className="relative overflow-x-auto">
      <table className="data-table min-w-[640px]">
        <thead>
          <tr>
            <th>Suggestion</th>
            <th>Agent</th>
            <th>Recommendation</th>
            <th>Decides</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {decisions.map((d) => (
            <tr key={d.id}>
              <td>
                <Link href={`/suggestions/${d.id}`} className="text-ui font-semibold text-primary hover:text-primary-pressed">
                  {d.title}
                </Link>
                <div className="mt-1 text-caption text-muted">{d.subject}</div>
              </td>
              <td>{agentName(d.agentId)}</td>
              <td>{d.options.find((o) => o.id === d.recommendedOptionId)?.label ?? "No recommendation"}</td>
              <td>{d.escalation ? "Administrator" : departmentName(d.approver)}</td>
              <td>
                <StatusBadge value={d.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
