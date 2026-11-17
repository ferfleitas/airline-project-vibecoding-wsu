"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useAgentsPaused } from "@/components/shell/console-shell";
import { Icon } from "@/components/shell/icon";
import { AuthorityBadge } from "@/components/ui/autonomy-badge";
import type { AgentGraph as Graph, GraphEdge, GraphNode, NodeTone } from "@/lib/agent-graph";
import { ENGINE_NODE, HUMAN_NODE, ORCHESTRATOR_NODE, STATE_NODE } from "@/lib/graph-ids";
import { cn } from "@/lib/utils";

const WIDTH = 1000;
const NODE_W = 196;
const NODE_H = 72;
const ROW = 88;
const TOP = 24;
const COLUMN = { state: 110, seat: 370, orchestrator: 640, human: 890 };

const TONE_COLOR: Record<NodeTone, string> = {
  critical: "#E5273D",
  caution: "#D99A00",
  review: "#4F6AD6",
  ok: "#0A7A1F",
  idle: "#8A90A8",
};

const TONE_LABEL: Record<NodeTone, string> = {
  critical: "Blocks",
  caution: "Unknown or at risk",
  review: "Needs a human",
  ok: "Clear",
  idle: "No signal",
};

const KIND_ICON: Record<GraphNode["kind"], string> = {
  state: "database",
  seat: "smart_toy",
  engine: "gavel",
  orchestrator: "hub",
  human: "person",
  custom: "extension",
  specified: "pending",
};

type Point = { x: number; y: number };

function layout(nodes: GraphNode[]): { positions: Map<string, Point>; height: number } {
  const positions = new Map<string, Point>();
  const seats = nodes.filter((node) => node.kind === "seat");
  const specified = nodes.filter((node) => node.kind === "specified");
  const custom = nodes.filter((node) => node.kind === "custom");
  const column = [...seats, ...specified, ...custom];
  column.forEach((node, index) => {
    const gap = node.kind === "seat" ? 0 : 20;
    positions.set(node.id, { x: COLUMN.seat, y: TOP + NODE_H / 2 + index * ROW + gap });
  });
  const seatCenter = seats.length > 0
    ? (positions.get(seats[0].id)!.y + positions.get(seats[seats.length - 1].id)!.y) / 2
    : TOP + NODE_H / 2;
  positions.set(STATE_NODE, { x: COLUMN.state, y: seatCenter });
  positions.set(ORCHESTRATOR_NODE, { x: COLUMN.orchestrator, y: seatCenter + 40 });
  positions.set(ENGINE_NODE, { x: COLUMN.orchestrator, y: Math.max(TOP + NODE_H / 2, seatCenter - 120) });
  positions.set(HUMAN_NODE, { x: COLUMN.human, y: seatCenter + 40 });
  const bottom = Math.max(...[...positions.values()].map((point) => point.y)) + NODE_H / 2 + TOP;
  return { positions, height: Math.max(bottom, 420) };
}

function edgePath(edge: GraphEdge, from: Point, to: Point): { d: string; labelAt: Point } {
  const half = NODE_W / 2;
  if (edge.kind === "checks") {
    const start = { x: from.x, y: from.y - NODE_H / 2 };
    const end = { x: to.x, y: to.y + NODE_H / 2 };
    return { d: `M ${start.x} ${start.y} L ${end.x} ${end.y}`, labelAt: { x: start.x + 8, y: (start.y + end.y) / 2 } };
  }
  if (to.x <= from.x) {
    const start = { x: from.x - half, y: from.y };
    const end = { x: to.x - half, y: to.y };
    const bulge = Math.min(start.x, end.x) - 70 - Math.abs(start.y - end.y) * 0.08;
    return {
      d: `M ${start.x} ${start.y} C ${bulge} ${start.y}, ${bulge} ${end.y}, ${end.x} ${end.y}`,
      labelAt: { x: bulge + 10, y: (start.y + end.y) / 2 },
    };
  }
  const start = { x: from.x + half, y: from.y };
  const end = { x: to.x - half, y: to.y };
  const mid = (start.x + end.x) / 2;
  return {
    d: `M ${start.x} ${start.y} C ${mid} ${start.y}, ${mid} ${end.y}, ${end.x} ${end.y}`,
    labelAt: { x: mid, y: (start.y + end.y) / 2 },
  };
}

function isAgent(node: GraphNode): boolean {
  return node.kind === "seat" || node.kind === "orchestrator" || node.kind === "custom";
}

function opensRecord(kind: GraphNode["kind"]): boolean {
  return kind === "orchestrator" || kind === "specified";
}

export function AgentGraph({ graph, focusId, onOpenAgent }: { graph: Graph; focusId?: string | null; onOpenAgent: (id: string) => void }) {
  const { paused } = useAgentsPaused();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (focusId && graph.nodes.some((node) => node.id === focusId)) setSelectedId(focusId);
  }, [focusId]);
  const { positions, height } = useMemo(() => layout(graph.nodes), [graph.nodes]);
  const selected = graph.nodes.find((node) => node.id === selectedId) ?? null;
  const linked = useMemo(() => {
    if (!selectedId) return null;
    const ids = new Set<string>([selectedId]);
    for (const edge of graph.edges) {
      if (edge.from === selectedId) ids.add(edge.to);
      if (edge.to === selectedId) ids.add(edge.from);
    }
    return ids;
  }, [graph.edges, selectedId]);
  const nodeById = useMemo(() => new Map(graph.nodes.map((node) => [node.id, node])), [graph.nodes]);

  return (
    <section id="agent-graph" className="flex scroll-mt-16 flex-col gap-3 rounded-[20px] bg-canvas p-4 shadow-sm" aria-labelledby="agent-graph-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="agent-graph-title" className="text-[17px] font-semibold text-ink">How the agents connect</h2>
          <p className="mt-0.5 max-w-3xl text-[12px] text-muted">
            Seats, the regulatory engine, and the decision queue for this snapshot.{" "}
            <Link href="/help#graph" className="font-semibold text-primary hover:underline">How the seats connect</Link>
          </p>
        </div>
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted" aria-label="Legend">
          {(Object.keys(TONE_LABEL) as NodeTone[]).map((tone) => (
            <li key={tone} className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: TONE_COLOR[tone] }} />
              {TONE_LABEL[tone]}
            </li>
          ))}
        </ul>
      </div>

      <div className="overflow-x-auto rounded-xl bg-surface">
        <svg
          viewBox={`0 0 ${WIDTH} ${height}`}
          className="block h-auto w-full min-w-[880px]"
          role="img"
          aria-label="Agent connection graph"
          onClick={() => setSelectedId(null)}
        >
          <defs>
            {(Object.keys(TONE_COLOR) as NodeTone[]).map((tone) => (
              <marker key={tone} id={`arrow-${tone}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill={TONE_COLOR[tone]} />
              </marker>
            ))}
          </defs>

          {graph.edges.map((edge) => {
            const from = positions.get(edge.from);
            const to = positions.get(edge.to);
            if (!from || !to) return null;
            const { d, labelAt } = edgePath(edge, from, to);
            const dimmed = linked !== null && !(linked.has(edge.from) && linked.has(edge.to) && (edge.from === selectedId || edge.to === selectedId));
            const source = nodeById.get(edge.from);
            const dashed = edge.kind === "declared" || edge.kind === "specified";
            const flowing = !paused && !dashed && edge.kind !== "reads";
            return (
              <g key={edge.id} opacity={dimmed ? 0.15 : source && !source.enabled ? 0.35 : 1}>
                <path
                  d={d}
                  fill="none"
                  stroke={TONE_COLOR[edge.tone]}
                  strokeWidth={edge.kind === "reads" ? 1.25 : 2}
                  strokeDasharray={dashed ? "5 5" : flowing ? "6 6" : undefined}
                  className={flowing ? "graph-flow" : undefined}
                  markerEnd={`url(#arrow-${edge.tone})`}
                />
                {edge.kind === "checks" || edge.kind === "queues" ? (
                  <text x={labelAt.x} y={labelAt.y - 6} className="fill-muted text-[11px]" textAnchor={edge.kind === "checks" ? "start" : "middle"}>
                    {edge.label}
                  </text>
                ) : null}
              </g>
            );
          })}

          {graph.nodes.map((node) => {
            const point = positions.get(node.id);
            if (!point) return null;
            const isSelected = node.id === selectedId;
            const dimmed = linked !== null && !linked.has(node.id);
            const showPaused = paused && isAgent(node) && node.enabled;
            return (
              <foreignObject
                key={node.id}
                x={point.x - NODE_W / 2}
                y={point.y - NODE_H / 2}
                width={NODE_W}
                height={NODE_H}
                opacity={dimmed ? 0.3 : 1}
              >
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    const next = isSelected ? null : node.id;
                    setSelectedId(next);
                    if (next && opensRecord(node.kind)) onOpenAgent(node.id);
                  }}
                  aria-pressed={isSelected}
                  aria-label={`${node.name}: ${showPaused ? "Paused" : node.status}`}
                  className={cn(
                    "flex h-full w-full flex-col justify-center gap-0.5 rounded-xl border-l-4 bg-canvas px-2.5 text-left shadow-sm ring-primary transition",
                    (node.kind === "custom" || node.kind === "specified") && "border border-dashed border-l-4",
                    isSelected ? "ring-2" : "hover:ring-1",
                    !node.enabled && "opacity-60",
                  )}
                  style={{ borderLeftColor: TONE_COLOR[showPaused ? "idle" : node.tone] }}
                >
                  <span className="flex items-center gap-1.5">
                    <Icon name={KIND_ICON[node.kind]} className="text-[15px] text-primary" />
                    <span className="truncate text-[12px] font-semibold leading-tight text-ink">{node.name}</span>
                  </span>
                  <span className="truncate text-[11px] leading-tight text-muted">{node.role}</span>
                  <span className="truncate font-mono text-[10.5px] font-semibold leading-tight" style={{ color: TONE_COLOR[showPaused ? "idle" : node.tone] }}>
                    {showPaused ? "Paused" : node.status}
                  </span>
                </button>
              </foreignObject>
            );
          })}
        </svg>
      </div>

      {selected ? (
        <NodeDetail node={selected} paused={paused && isAgent(selected) && selected.enabled} onOpenAgent={onOpenAgent} />
      ) : (
        <p className="text-[12px] text-muted">Select a node to see its state and what it is connected to.</p>
      )}
    </section>
  );
}

function NodeDetail({ node, paused, onOpenAgent }: { node: GraphNode; paused: boolean; onOpenAgent: (id: string) => void }) {
  const tone = paused ? "idle" : node.tone;
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-hairline bg-surface p-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-[14px] font-semibold text-ink">{node.name}</h3>
          {node.authority ? <AuthorityBadge authority={node.authority} /> : null}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-canvas px-2 py-0.5 text-[11px] font-semibold" style={{ color: TONE_COLOR[tone] }}>
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: TONE_COLOR[tone] }} />
            {paused ? "Paused" : node.status}
          </span>
        </div>
        <p className="mt-0.5 text-[12px] text-muted">{node.role}</p>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {node.details.map((detail) => (
            <li key={detail} className="rounded-full bg-canvas px-2 py-0.5 font-mono text-[11px] text-on-surface">{detail}</li>
          ))}
        </ul>
      </div>
      <div className="flex shrink-0 gap-2">
        {node.kind === "seat" ? (
          <button type="button" onClick={() => onOpenAgent(node.id)} className="h-8 rounded-full bg-action px-3 text-[12px] font-semibold text-on-action hover:bg-action-pressed">
            Edit profile
          </button>
        ) : null}
        {opensRecord(node.kind) ? (
          <button type="button" onClick={() => onOpenAgent(node.id)} className="h-8 rounded-full bg-action px-3 text-[12px] font-semibold text-on-action hover:bg-action-pressed">
            View record
          </button>
        ) : null}
        {node.kind === "seat" || node.kind === "custom" ? (
          <Link href="/settings#agents" className="flex h-8 items-center rounded-full px-3 text-[12px] font-semibold text-primary hover:bg-canvas">
            Customize in Settings
          </Link>
        ) : null}
        {node.kind === "orchestrator" || node.kind === "human" ? (
          <Link href="/desk" className="flex h-8 items-center rounded-full px-3 text-[12px] font-semibold text-primary hover:bg-canvas">
            Open approvals
          </Link>
        ) : null}
      </div>
    </div>
  );
}
