import { agentLabel } from "@/lib/engine/agents";
import type { IssueView } from "@/lib/server/model";
import { SeverityBadge, Tag } from "./ui";

const ORDER = { critica: 0, alta: 1, media: 2 } as const;

export function sortIssues(issues: IssueView[]): IssueView[] {
  return [...issues].sort((a, b) => {
    if (a.resolved !== b.resolved) return a.resolved ? 1 : -1;
    return ORDER[a.severity] - ORDER[b.severity];
  });
}

export function ProblemsTable({ issues }: { issues: IssueView[] }) {
  if (issues.length === 0) return <p className="text-ui text-muted">Sin problemas visibles para tu rol.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[680px] text-left">
        <thead>
          <tr className="border-b border-hairline text-caption text-muted">
            <th className="pb-3 pr-4 font-medium">Severidad</th>
            <th className="pb-3 pr-4 font-medium">Problema</th>
            <th className="pb-3 pr-4 font-medium">Agente</th>
            <th className="pb-3 pr-4 font-medium">Posible solución</th>
            <th className="pb-3 font-medium">Estado</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-hairline">
          {sortIssues(issues).map((i) => (
            <tr key={i.id} className={`align-top ${i.resolved ? "text-muted" : ""}`}>
              <td className="py-4 pr-4">
                <SeverityBadge severity={i.severity} />
              </td>
              <td className="py-4 pr-4">
                <div className="text-ui font-semibold text-ink">{i.title}</div>
                <div className="mt-1 text-caption text-muted">{i.detail}</div>
              </td>
              <td className="py-4 pr-4 text-caption">{agentLabel(i.agentId)}</td>
              <td className="py-4 pr-4 text-caption">
                {i.suggestion}
                {i.decisionId ? (
                  <a href={`#${i.decisionId}`} className="mt-1 block font-medium text-primary hover:text-primary-pressed">
                    Ver decisión
                  </a>
                ) : null}
              </td>
              <td className="py-4">{i.resolved ? <Tag tone="success">Resuelto</Tag> : <Tag tone="caution">Abierto</Tag>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
