import { isSeatId } from "@/lib/agent-profile";
import { AUTHORITY_LABEL, type AgentReport, type Authority } from "@/lib/contract";
import type { CustomAgent } from "@/lib/custom-agents";
import { ENGINE_NODE, HUMAN_NODE, ORCHESTRATOR_NODE, STATE_NODE } from "@/lib/graph-ids";
import { OPTION_TITLE, type ExecutionState } from "@/lib/execution-state";
import type { Orchestration } from "@/lib/orchestrate";
import { seatContract, type RegulatoryState } from "@/lib/regulatory-engine";
import type { DeskSeed } from "@/lib/seed-types";
import { listSpecifiedAgents, specifiedEdges } from "@/lib/specified-agents";

export type NodeTone = "critical" | "caution" | "review" | "ok" | "idle";
export type GraphNodeKind = "state" | "seat" | "engine" | "orchestrator" | "human" | "custom" | "specified";
export type GraphEdgeKind = "reads" | "reports" | "checks" | "queues" | "declared" | "specified";

export type GraphNode = {
  id: string;
  kind: GraphNodeKind;
  name: string;
  role: string;
  authority: Authority | null;
  tone: NodeTone;
  status: string;
  details: string[];
  enabled: boolean;
};

export type GraphEdge = {
  id: string;
  from: string;
  to: string;
  kind: GraphEdgeKind;
  label: string;
  tone: NodeTone;
};

export type AgentGraph = {
  nodes: GraphNode[];
  edges: GraphEdge[];
};

const SEVERITY: RegulatoryState[] = ["NONCOMPLIANT", "UNKNOWN", "HUMAN_REVIEW_REQUIRED", "AT_RISK", "COMPLIANT"];

const STATE_TONE: Record<RegulatoryState, NodeTone> = {
  NONCOMPLIANT: "critical",
  UNKNOWN: "caution",
  AT_RISK: "caution",
  HUMAN_REVIEW_REQUIRED: "review",
  COMPLIANT: "ok",
};

function stateLabel(state: RegulatoryState): string {
  return state === "HUMAN_REVIEW_REQUIRED" ? "Human review" : state;
}

function worst(states: RegulatoryState[]): RegulatoryState | null {
  if (states.length === 0) return null;
  return [...states].sort((a, b) => SEVERITY.indexOf(a) - SEVERITY.indexOf(b))[0];
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function seatNode(report: AgentReport, orchestration: Orchestration): GraphNode {
  const id = report.identity.id;
  const owned = new Set(isSeatId(id) ? seatContract(id).ruleIds : []);
  const visible = orchestration.options.filter((option) => option.visible);
  const byRule = new Map<string, { state: RegulatoryState; options: string[] }>();
  for (const option of visible) {
    for (const finding of option.regulation.findings) {
      if (!owned.has(finding.ruleId)) continue;
      const current = byRule.get(finding.ruleId);
      if (!current) {
        byRule.set(finding.ruleId, { state: finding.state, options: [option.title] });
        continue;
      }
      current.options.push(option.title);
      if (SEVERITY.indexOf(finding.state) < SEVERITY.indexOf(current.state)) current.state = finding.state;
    }
  }
  const flags = visible.filter((option) => option.flags.some((flag) => flag.agent === report.identity.name)).length;
  const top = worst([...byRule.values()].map((item) => item.state));
  const topRules = top ? [...byRule.entries()].filter(([, item]) => item.state === top).map(([ruleId]) => ruleId) : [];
  const ruleLines = [...byRule.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([ruleId, item]) => `${ruleId} ${stateLabel(item.state)}`);
  return {
    id,
    kind: "seat",
    name: report.identity.name,
    role: report.identity.role,
    authority: report.authority,
    tone: top ? STATE_TONE[top] : "idle",
    status: top ? `${stateLabel(top)} on ${topRules.join(", ")}` : "No rule finding on the board",
    details: [
      AUTHORITY_LABEL[report.authority],
      `Flags ${plural(flags, "option")}`,
      plural(report.unknowns.length, "unknown"),
      ...ruleLines,
    ],
    enabled: true,
  };
}

function specifiedNode(agent: { id: string; name: string; objective: string; authority: Authority | null }): GraphNode {
  return {
    id: agent.id,
    kind: "specified",
    name: agent.name,
    role: agent.objective || "Specified in the agent system",
    authority: agent.authority,
    tone: "idle",
    status: "Specified, not in this run",
    details: [
      ...(agent.authority ? [AUTHORITY_LABEL[agent.authority]] : ["No authority on this record"]),
      "Not executed on this snapshot",
      "No deterministic tool on this console",
    ],
    enabled: true,
  };
}

function customNode(agent: CustomAgent): GraphNode {
  return {
    id: agent.id,
    kind: "custom",
    name: agent.name,
    role: agent.role,
    authority: agent.authority,
    tone: "idle",
    status: agent.enabled ? "Declared, not in this run" : "Off",
    details: [
      AUTHORITY_LABEL[agent.authority],
      agent.connectsTo.length === 0 ? "No connections" : `Connects to ${plural(agent.connectsTo.length, "node")}`,
      plural(agent.rules.length, "rule"),
      ...(agent.humanCounterpart ? [`Human: ${agent.humanCounterpart}`] : []),
    ],
    enabled: agent.enabled,
  };
}

export function buildAgentGraph(
  seed: DeskSeed,
  reports: AgentReport[],
  orchestration: Orchestration,
  execution: ExecutionState,
  customAgents: CustomAgent[],
): AgentGraph {
  const seats = reports.map((report) => seatNode(report, orchestration));
  const visible = orchestration.options.filter((option) => option.visible);
  const hidden = orchestration.options.filter((option) => !option.visible);
  const engineState = worst(visible.map((option) => option.regulation.state));
  const ranked = orchestration.rankedOptionId;

  const nodes: GraphNode[] = [
    {
      id: STATE_NODE,
      kind: "state",
      name: "Shared state",
      role: "Snapshot every seat reads",
      authority: null,
      tone: "ok",
      status: `Seed ${seed.manifest.seedVersion}`,
      details: ["Keynote, workbook, schedule, tiers", "Seats read it and do not call each other"],
      enabled: true,
    },
    ...seats,
    {
      id: ENGINE_NODE,
      kind: "engine",
      name: "Regulatory engine",
      role: "Deterministic tool, not an agent",
      authority: null,
      tone: engineState ? STATE_TONE[engineState] : "idle",
      status: engineState ? `Worst state ${stateLabel(engineState)}` : "No option on the board",
      details: [
        ...visible.map((option) => `${option.title}: ${stateLabel(option.regulation.state)}`),
        ...hidden.map((option) => `${option.title}: not on the board`),
        `Rules ${orchestration.rulesVersion}`,
      ],
      enabled: true,
    },
    {
      id: ORCHESTRATOR_NODE,
      kind: "orchestrator",
      name: orchestration.identity.name,
      role: orchestration.identity.role,
      authority: orchestration.authority,
      tone: ranked ? "ok" : "caution",
      status: ranked ? `Ranks ${OPTION_TITLE[ranked]}` : "No option ranked",
      details: [
        plural(orchestration.conflicts.length, "open conflict"),
        `${plural(visible.length, "option")} on the board`,
        plural(orchestration.unknowns.length, "unknown"),
      ],
      enabled: true,
    },
    {
      id: HUMAN_NODE,
      kind: "human",
      name: "Pilot in command + dispatcher",
      role: "Final authority",
      authority: "human_decides",
      tone: execution.decision ? "ok" : "review",
      status: execution.decision ? `Recorded: ${OPTION_TITLE[execution.decision.optionId]}` : "Awaiting a decision",
      details: [
        orchestration.humanCounterpart,
        ...(execution.decision ? [`At ${execution.decision.recordedAt}`] : []),
      ],
      enabled: true,
    },
    ...customAgents.map(customNode),
    ...listSpecifiedAgents().map(specifiedNode),
  ];

  const edges: GraphEdge[] = [
    ...seats.flatMap((seat): GraphEdge[] => [
      { id: `${STATE_NODE}->${seat.id}`, from: STATE_NODE, to: seat.id, kind: "reads", label: "reads", tone: "idle" },
      { id: `${seat.id}->${ORCHESTRATOR_NODE}`, from: seat.id, to: ORCHESTRATOR_NODE, kind: "reports", label: "report", tone: seat.tone },
    ]),
    {
      id: `${ORCHESTRATOR_NODE}->${ENGINE_NODE}`,
      from: ORCHESTRATOR_NODE,
      to: ENGINE_NODE,
      kind: "checks",
      label: "routes every option",
      tone: engineState ? STATE_TONE[engineState] : "idle",
    },
    {
      id: `${ORCHESTRATOR_NODE}->${HUMAN_NODE}`,
      from: ORCHESTRATOR_NODE,
      to: HUMAN_NODE,
      kind: "queues",
      label: "decision queue",
      tone: execution.decision ? "ok" : "review",
    },
    ...customAgents.flatMap((agent) => agent.connectsTo.map((target): GraphEdge => ({
      id: `${agent.id}->${target}`,
      from: agent.id,
      to: target,
      kind: "declared",
      label: "declared",
      tone: "idle",
    }))),
    ...specifiedEdges().map((edge): GraphEdge => ({
      id: `specified:${edge.from}->${edge.to}`,
      from: edge.from,
      to: edge.to,
      kind: "specified",
      label: "specified",
      tone: "idle",
    })),
  ];

  return { nodes, edges };
}
