import Link from "next/link";
import { AgentStatusBadge, Flash, Hero, Panel, Tag, type PageQuery } from "@/components/ui";
import { AGENTS, departmentName } from "@/lib/engine/catalog";
import { PARAM_DEFS } from "@/lib/engine/settings";
import { requireAdmin } from "@/lib/server/auth";
import { loadModel } from "@/lib/server/model";

export default async function AgentsPage({ searchParams }: { searchParams: PageQuery }) {
  await requireAdmin();
  const query = await searchParams;
  const model = loadModel();

  return (
    <>
      <Flash query={query} />
      <Hero eyebrow="Administration" title="Agents" description="Every agent, its status and its settings." />
      <Panel title={`${AGENTS.length} agents`}>
        <div className="relative overflow-x-auto">
          <table className="data-table min-w-[720px]">
            <thead>
              <tr><th>Agent</th><th>Department</th><th>Status</th><th>Settings</th><th><span className="sr-only">Open</span></th></tr>
            </thead>
            <tbody>
              {AGENTS.map((a) => {
                const changed = Object.keys(model.overrides).filter(
                  (key) =>
                    key === `agent:${a.id}` ||
                    key.startsWith(`app:${a.id}.`) ||
                    PARAM_DEFS.some((d) => d.agentId === a.id && key === `param:${d.key}`),
                ).length;
                return (
                  <tr key={a.id}>
                    <td>
                      <div className="text-ui font-semibold text-ink">{a.name}</div>
                      <div className="mt-1 text-caption text-muted">{a.humanOwner}</div>
                    </td>
                    <td>{departmentName(a.departmentId)}</td>
                    <td>
                      <AgentStatusBadge value={model.states[a.id].status} />
                      {model.states[a.id].reasons.length ? <div className="mt-1 text-caption text-muted">{model.states[a.id].reasons.join(" ")}</div> : null}
                    </td>
                    <td>{changed ? <Tag tone="primary">{changed} changed</Tag> : <Tag>Default</Tag>}</td>
                    <td className="text-right">
                      <Link href={`/admin/agents/${a.id}`} className="btn-secondary h-8 px-3">
                        Configure
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
