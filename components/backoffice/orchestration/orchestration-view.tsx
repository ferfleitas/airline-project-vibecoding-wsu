"use client";

import { useRouter } from "next/navigation";
import { AgentGraph } from "@/components/agents/agent-graph";
import { StatusChip, type Capability } from "@/components/backoffice/status-chip";
import type { AgentGraph as Graph } from "@/lib/agent-graph";
import { Icon } from "@/components/shell/icon";

const FLOW: { label: string; detail: string; capability: Capability; icon: string }[] = [
  { label: "Input", detail: "Scenario seed: keynote card, workbook, schedule, tiers", capability: "simulated", icon: "input" },
  { label: "Five specialists", detail: "Weather / ATC, Aircraft / Dispatch, Crew, Passenger, Maintenance. Read the seed. Never call each other.", capability: "runtime", icon: "smart_toy" },
  { label: "Orchestrator", detail: "Synchronous function. Builds three predefined options and the conflict list.", capability: "runtime", icon: "hub" },
  { label: "Regulatory engine", detail: "Deterministic rules. Marks each option COMPLIANT, AT_RISK, UNKNOWN, NONCOMPLIANT, or needs human review.", capability: "runtime", icon: "gavel" },
  { label: "Decision options", detail: "Hold or continue to MCI, Divert to STL, Return to DEN (only when a human asserts it is legal).", capability: "runtime", icon: "alt_route" },
  { label: "Human decision", detail: "Pilot in command and dispatcher record the choice in Decision Room.", capability: "runtime", icon: "person" },
];

const RELATIONSHIPS: { capability: Capability; label: string; note: string }[] = [
  { capability: "runtime", label: "Executed", note: "A function call in the current synchronous run." },
  { capability: "runtime", label: "Runtime dependency", note: "Reads shared state at evaluation time." },
  { capability: "custom", label: "Declared", note: "Operator declaration on this console. Not a runtime call." },
  { capability: "planned", label: "Planned", note: "Written in the agent system file. Not called." },
];

export function OrchestrationView({ graph, rulesVersion, systemVersion }: { graph: Graph; rulesVersion: string; systemVersion: string }) {
  const router = useRouter();
  const declaredCount = graph.edges.filter((edge) => edge.kind === "declared").length;
  const plannedCount = graph.edges.filter((edge) => edge.kind === "specified").length;

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 lg:px-6">
      <header className="flex flex-col gap-1">
        <p className="font-mono text-[11px] uppercase tracking-wider text-muted">AI control</p>
        <h1 className="text-[26px] font-semibold tracking-tight text-ink sm:text-[32px]">Orchestration</h1>
        <p className="max-w-3xl text-[13px] text-muted">
          How the decision is produced today. The sequence is fixed in code (<span className="font-mono">lib/orchestrate.ts</span>). This is a read-only inspector, not a workflow builder.
        </p>
        <p className="font-mono text-[11px] text-muted">Rules {rulesVersion} · Agent system {systemVersion}</p>
      </header>

      <section aria-label="Execution flow" className="rounded-[20px] border border-hairline bg-canvas p-4">
        <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-muted">Execution flow, one synchronous pass</h2>
        <ol className="grid gap-2 md:grid-cols-3 xl:grid-cols-6">
          {FLOW.map((step, index) => (
            <li key={step.label} className="flex flex-col gap-2 rounded-[14px] border border-hairline bg-surface p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-mono text-[11px] text-muted">
                  <span>{index + 1}</span>
                  <Icon name={step.icon} className="text-[16px] text-primary" />
                </span>
                <StatusChip capability={step.capability} />
              </div>
              <p className="text-[13px] font-semibold text-ink">{step.label}</p>
              <p className="text-[12px] leading-snug text-muted">{step.detail}</p>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
        <AgentGraph graph={graph} onOpenAgent={(id) => router.push(`/agents/${encodeURIComponent(id)}`)} />
        <aside className="flex flex-col gap-4">
          <section className="rounded-[16px] border border-hairline bg-canvas p-4">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">Relationship types</h2>
            <ul className="mt-3 flex flex-col gap-3">
              {RELATIONSHIPS.map((item) => (
                <li key={item.label} className="flex flex-col gap-1">
                  <StatusChip capability={item.capability} label={item.label} className="w-fit" />
                  <span className="text-[12px] text-muted">{item.note}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-[16px] border border-hairline bg-canvas p-4 text-[12px] text-muted">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">On this graph</h2>
            <dl className="mt-2 grid grid-cols-2 gap-y-1">
              <dt>Nodes</dt><dd className="text-right font-mono text-ink">{graph.nodes.length}</dd>
              <dt>Edges</dt><dd className="text-right font-mono text-ink">{graph.edges.length}</dd>
              <dt>Declared edges</dt><dd className="text-right font-mono text-ink">{declaredCount}</dd>
              <dt>Planned edges</dt><dd className="text-right font-mono text-ink">{plannedCount}</dd>
            </dl>
            <p className="mt-3">Agents do not call each other at runtime. Every edge between seats is a shared-state read or a report to the orchestrator.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
