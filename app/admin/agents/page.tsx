import Link from "next/link";
import { AgentStatusBadge, Flash, Hero, Tag, type PageQuery } from "@/components/ui";
import { AGENTS, DEPARTMENTS } from "@/lib/engine/catalog";
import { PARAM_DEFS } from "@/lib/engine/settings";
import { requireAdmin } from "@/lib/server/auth";
import { QUESTION } from "@/lib/server/missions";
import { loadModel } from "@/lib/server/model";

export default async function DepartmentsPage({ searchParams }: { searchParams: PageQuery }) {
  await requireAdmin();
  const query = await searchParams;
  const model = loadModel();

  return (
    <>
      <Flash query={query} />
      <Hero eyebrow="Administration" title="Departments" description={`${DEPARTMENTS.length} departments, each with one agent. Open one to see what its agent may do and to change its settings.`} />
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {DEPARTMENTS.map((d) => {
          const agent = AGENTS.find((a) => a.id === d.agentId)!;
          const state = model.states[agent.id];
          const open = model.decisions.filter((x) => x.pending && (x.escalation ? "coo" : x.approver) === d.id).length;
          const changed = Object.keys(model.overrides).filter(
            (key) => key === `agent:${agent.id}` || key.startsWith(`app:${agent.id}.`) || PARAM_DEFS.some((p) => p.agentId === agent.id && key === `param:${p.key}`),
          ).length;
          return (
            <li key={d.id}>
              <Link href={`/admin/agents/${agent.id}`} className="card flex h-full flex-col gap-2 transition-colors hover:border-primary">
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-title text-ink">{d.name}</span>
                  <AgentStatusBadge value={state.status} />
                </span>
                <span className="text-ui text-muted">{QUESTION[d.id]}</span>
                <span className="mt-auto flex flex-wrap items-center gap-2 pt-2 text-caption text-muted">
                  {open ? `${open} open decision${open === 1 ? "" : "s"}` : "No open decisions"}
                  {agent.hardBlock ? <Tag>Can block</Tag> : null}
                  {changed ? <Tag tone="primary">{changed} changed</Tag> : null}
                </span>
                {state.reasons.length ? <span className="text-caption text-caution-ink">{state.reasons.join(" ")}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
