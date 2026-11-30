import Link from "next/link";
import type { AgentInfo } from "@/lib/engine/catalog";
import { AUTONOMY_LABEL } from "@/lib/engine/settings";
import { effectiveAutonomy } from "@/lib/engine/context";
import type { Autonomy } from "@/lib/engine/types";
import type { Model } from "@/lib/server/model";
import { canConfigureAgent, type Actor } from "@/lib/server/permissions";
import { AgentStatusBadge, Tag } from "./ui";

function Bullets({ items }: { items: string[] }) {
  if (items.length === 0) return <p className="mt-2 text-caption text-muted">—</p>;
  return (
    <ul className="mt-2 list-disc space-y-1 pl-5 text-caption text-body">
      {items.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  );
}

/** Status and decision rights of one agent, with the current autonomy settings applied. */
export function AgentSummary({ agent, model, user }: { agent: AgentInfo; model: Model; user: Actor }) {
  const state = model.states[agent.id];
  const byLevel = (level: Autonomy) =>
    agent.actions.filter((a) => effectiveAutonomy(model.settings, agent.id, a.name) === level).map((a) => a.label);

  return (
    <article className="card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="h2">{agent.name}</h2>
          <p className="mt-1 text-caption text-muted">Human owner: {agent.humanOwner}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AgentStatusBadge value={state.status} />
          {agent.hardBlock ? <Tag tone="critical">Can block</Tag> : null}
          {canConfigureAgent(user, model.permissions, agent.id) ? (
            <Link href={`/admin/agents/${agent.id}`} className="btn-secondary h-8 px-3">
              Configure
            </Link>
          ) : null}
        </div>
      </div>

      <p className="mt-4 text-ui text-body">{agent.objective}</p>

      {state.reasons.length ? (
        <div className="mt-4 rounded-control bg-caution-tint px-4 py-3 text-caption text-caution-ink">
          {state.reasons.join(" ")} {state.status !== "disabled" && agent.failureMode ? `Fallback: ${agent.failureMode}` : ""}
        </div>
      ) : null}

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        {(Object.keys(AUTONOMY_LABEL) as Autonomy[]).map((level) => (
          <div key={level}>
            <div className="eyebrow">{AUTONOMY_LABEL[level]}</div>
            <Bullets items={byLevel(level)} />
          </div>
        ))}
        <div>
          <div className="eyebrow">Channels to people</div>
          <Bullets items={agent.channels.filter((c) => model.settings.agents[agent.id].channels[c.id]).map((c) => c.label)} />
        </div>
        <div>
          <div className="eyebrow">Never allowed</div>
          <Bullets items={agent.forbidden} />
        </div>
      </div>

      {agent.subagents.length ? (
        <div className="mt-5">
          <div className="eyebrow">Subagents</div>
          <ul className="mt-2 space-y-2">
            {agent.subagents.map((s) => (
              <li key={s.name} className="flex flex-wrap items-center gap-2 text-caption text-body">
                <Tag tone={s.built ? "success" : "neutral"}>{s.built ? "Active" : "Planned"}</Tag>
                <span className="font-semibold text-ink">{s.name}</span> {s.objective}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </article>
  );
}
