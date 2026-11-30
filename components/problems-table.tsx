import Link from "next/link";
import { agentName } from "@/lib/engine/catalog";
import type { IssueView } from "@/lib/server/model";
import { SeverityBadge, Tag } from "./ui";

const ORDER = { critical: 0, high: 1, medium: 2 } as const;

export function ProblemsTable({ issues }: { issues: IssueView[] }) {
  if (issues.length === 0) return <p className="text-ui text-muted">No problems visible to you.</p>;
  const sorted = [...issues].sort((a, b) => Number(a.resolved) - Number(b.resolved) || ORDER[a.severity] - ORDER[b.severity]);
  return (
    <div className="relative overflow-x-auto">
      <table className="data-table min-w-[680px]">
        <thead>
          <tr>
            <th>Severity</th>
            <th>Problem</th>
            <th>Agent</th>
            <th>Possible solution</th>
            <th>State</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((i) => (
            <tr key={i.id}>
              <td>
                <SeverityBadge value={i.severity} />
              </td>
              <td>
                <div className="text-ui font-semibold text-ink">{i.title}</div>
                <div className="mt-1 text-caption text-muted">{i.detail}</div>
              </td>
              <td>{agentName(i.agentId)}</td>
              <td>
                {i.suggestion}
                {i.decisionId ? (
                  <Link href={`/suggestions/${i.decisionId}`} className="mt-1 block font-medium text-primary hover:text-primary-pressed">
                    View suggestion
                  </Link>
                ) : null}
              </td>
              <td>{i.resolved ? <Tag tone="success">Resolved</Tag> : <Tag tone="caution">Open</Tag>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
