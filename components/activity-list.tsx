import { agentName } from "@/lib/engine/catalog";
import type { Activity } from "@/lib/engine/types";
import { Tag } from "./ui";

export function ActivityList({ items }: { items: Activity[] }) {
  if (items.length === 0) return <p className="text-ui text-muted">No agent activity.</p>;
  return (
    <ul className="divide-y divide-hairline">
      {items.map((a) => (
        <li key={a.id} className="flex flex-wrap items-center gap-2 py-3 text-caption text-body">
          <span className="font-mono text-muted">{a.at}</span>
          <span className="font-semibold text-ink">{agentName(a.agentId)}:</span>
          <span>{a.description}</span>
          {a.held ? <Tag tone="caution">Held for approval</Tag> : null}
        </li>
      ))}
    </ul>
  );
}
