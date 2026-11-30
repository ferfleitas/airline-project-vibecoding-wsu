import Link from "next/link";
import { AGENTS, agentName } from "@/lib/engine/catalog";
import type { AgentStates } from "@/lib/engine/status";
import { appStatus } from "@/lib/engine/status";
import type { EngineSettings } from "@/lib/engine/settings";
import type { AgentId } from "@/lib/engine/types";
import { AgentStatusBadge } from "./ui";

const BORDER = {
  online: "border-success/50",
  degraded: "border-action",
  offline: "border-critical",
  disabled: "border-dashed border-faint",
} as const;

const LINE = { online: "stroke-success", degraded: "stroke-action", offline: "stroke-critical", disabled: "stroke-faint" } as const;

function Node({ id, settings, states }: { id: AgentId; settings: EngineSettings; states: AgentStates }) {
  const agent = AGENTS.find((a) => a.id === id)!;
  const connected = agent.apps.filter((a) => appStatus(settings.apps[a.id]) === "connected").length;
  return (
    <Link href={`/admin/agents/${id}`} className={`block rounded-control border-2 bg-canvas p-2.5 text-center hover:bg-surface-raised ${BORDER[states[id].status]}`}>
      <span className="block text-caption font-semibold text-ink">{agentName(id)}</span>
      <span className="mt-1 block">
        <AgentStatusBadge value={states[id].status} />
      </span>
      <span className="mt-1 block text-caption text-muted">
        {connected}/{agent.apps.length} apps
      </span>
    </Link>
  );
}

/** The orchestrator in the middle, connected to every department agent. */
export function HubMap({ settings, states }: { settings: EngineSettings; states: AgentStates }) {
  const spokes = AGENTS.filter((a) => a.id !== "orchestrator_agent").map((a, i, list) => {
    const angle = (i / list.length) * 2 * Math.PI - Math.PI / 2;
    return { id: a.id, x: 50 + 41 * Math.cos(angle), y: 50 + 41 * Math.sin(angle) };
  });

  return (
    <>
      <div className="relative hidden h-[600px] lg:block">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
          {spokes.map((s) => (
            <line
              key={s.id}
              x1="50"
              y1="50"
              x2={s.x}
              y2={s.y}
              vectorEffect="non-scaling-stroke"
              strokeWidth="2"
              strokeDasharray={states[s.id].status === "online" ? undefined : "6 5"}
              className={LINE[states[s.id].status]}
            />
          ))}
        </svg>
        {[{ id: "orchestrator_agent" as const, x: 50, y: 50 }, ...spokes].map((s) => (
          <div key={s.id} className="absolute w-36 -translate-x-1/2 -translate-y-1/2" style={{ left: `${s.x}%`, top: `${s.y}%` }}>
            <Node id={s.id} settings={settings} states={states} />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:hidden">
        {AGENTS.map((a) => (
          <Node key={a.id} id={a.id} settings={settings} states={states} />
        ))}
      </div>
    </>
  );
}
