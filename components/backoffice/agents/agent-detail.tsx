import Link from "next/link";
import type { ReactNode } from "react";
import { StatusChip, NotConfigured, type Capability } from "@/components/backoffice/status-chip";
import { AgentRecord } from "@/components/agents/agent-record";
import { Icon } from "@/components/shell/icon";
import { AuthorityBadge } from "@/components/ui/autonomy-badge";
import type { AgentCatalogEntry } from "@/lib/agent-catalog";
import type { AgentGraph, GraphEdge } from "@/lib/agent-graph";
import type { RegistryEntry } from "@/lib/agent-registry";
import { NOT_CONFIGURED } from "@/lib/agent-registry";
import type { MockExecution } from "@/lib/mockups";

export function capabilityOf(entry: RegistryEntry): Capability {
  if (entry.status === "runtime") return "runtime";
  if (entry.status === "declared") return "declared";
  return "custom";
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-hairline py-2.5 last:border-0 sm:flex-row sm:gap-4">
      <dt className="w-40 shrink-0 font-mono text-[11px] uppercase tracking-wider text-muted">{label}</dt>
      <dd className="min-w-0 text-[13px] text-ink">{children}</dd>
    </div>
  );
}

function ValueList({ items }: { items: string[] }) {
  if (items.length === 1 && items[0] === NOT_CONFIGURED) return <NotConfigured />;
  return (
    <ul className="flex flex-col gap-1">
      {items.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}
    </ul>
  );
}

export function AgentOverview({ entry, record }: { entry: RegistryEntry; record: AgentCatalogEntry | null }) {
  const declared = entry.status === "declared";
  return (
    <div className="flex flex-col gap-4">
      {declared ? (
        <div className="flex flex-col gap-1 rounded-[14px] border border-dashed border-hairline bg-surface p-4">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-ink">
            <Icon name="description" className="text-[18px] text-muted" />
            Declared agent. Not implemented in the current runtime.
          </div>
          <p className="text-[12px] text-muted">
            Defined in <span className="font-mono">disruption_agent_system_v2.json</span>. It has no runtime code, no tool execution, and no action execution on this console.
          </p>
          <a href="#specification" className="mt-2 inline-flex w-fit items-center gap-1 text-[12px] font-semibold text-primary hover:underline">
            View specification <Icon name="arrow_downward" className="text-[14px]" />
          </a>
        </div>
      ) : null}

      <dl className="rounded-[14px] border border-hairline bg-canvas px-4">
        <Field label="Purpose">{entry.role}</Field>
        <Field label="Authority">{entry.authority ? <AuthorityBadge authority={entry.authority} /> : <NotConfigured />}</Field>
        <Field label="Human counterpart">{entry.humanCounterpart === NOT_CONFIGURED ? <NotConfigured /> : entry.humanCounterpart}</Field>
        <Field label="Implementation">
          <span className="flex flex-col gap-1">
            <span>{entry.implementation}</span>
            <span className="font-mono text-[11px] text-muted">{entry.source}</span>
          </span>
        </Field>
        <Field label="Inputs"><ValueList items={entry.inputs} /></Field>
        <Field label="Outputs"><ValueList items={entry.outputs} /></Field>
        <Field label="Tools">{declared ? <span className="text-muted">Declared only</span> : <NotConfigured text="No tool bindings in current runtime" />}</Field>
        <Field label="Last run">{entry.lastRun}</Field>
      </dl>

      {record ? (
        <div id="specification" className="scroll-mt-20 rounded-[14px] border border-hairline bg-canvas p-4">
          <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-muted">
            {declared ? "Specification" : "Specification record"}
          </h2>
          <AgentRecord entry={record} />
        </div>
      ) : null}
    </div>
  );
}

export function RuntimeConfiguration({ entry, notConfigured }: { entry: RegistryEntry; notConfigured: string[] }) {
  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-[14px] border border-hairline bg-canvas p-4">
        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">Runtime configuration</h2>
        <p className="mt-1 text-[12px] text-muted">Values that change how the agent runs. Read from the code, not editable here.</p>
        <dl className="mt-3">
          <Field label="Execution type">{entry.status === "runtime" ? "Synchronous function call per request" : <NotConfigured />}</Field>
          <Field label="Implementation">{entry.implementation}</Field>
          <Field label="Enabled">{entry.enabled ? "Yes" : <span className="text-muted">No</span>}</Field>
          {notConfigured.map((field) => (
            <Field key={field} label={field}><NotConfigured /></Field>
          ))}
        </dl>
      </section>
    </div>
  );
}

function edgeCapability(edge: GraphEdge): { capability: Capability; label: string; note: string } {
  if (edge.kind === "declared") return { capability: "custom", label: "Declared", note: "Operator declaration. Not a runtime call." };
  if (edge.kind === "specified") return { capability: "planned", label: "Planned", note: "Specified in the agent system file. Not called." };
  if (edge.kind === "reads") return { capability: "runtime", label: "Runtime dependency", note: "Read at evaluation time." };
  return { capability: "runtime", label: "Executed", note: "Runs in the synchronous evaluation." };
}

export function AgentDependencies({ id, graph }: { id: string; graph: AgentGraph }) {
  const nameOf = new Map(graph.nodes.map((node) => [node.id, node.name]));
  const edges = graph.edges.filter((edge) => edge.from === id || edge.to === id);
  if (edges.length === 0) {
    return <p className="text-[13px] text-muted">No connections are recorded for this agent in the graph.</p>;
  }
  return (
    <ul className="flex flex-col divide-y divide-hairline rounded-[14px] border border-hairline bg-canvas">
      {edges.map((edge) => {
        const outbound = edge.from === id;
        const other = nameOf.get(outbound ? edge.to : edge.from) ?? (outbound ? edge.to : edge.from);
        const meta = edgeCapability(edge);
        return (
          <li key={edge.id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-[13px] text-ink">
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted">{outbound ? "To" : "From"}</span>{" "}
              <span className="font-semibold">{other}</span>
              <span className="ml-2 text-[12px] text-muted">{meta.note}</span>
            </div>
            <StatusChip capability={meta.capability} label={meta.label} />
          </li>
        );
      })}
    </ul>
  );
}

export function AgentExecutions({ entry, runs }: { entry: RegistryEntry; runs: MockExecution[] }) {
  if (entry.status !== "runtime") {
    return (
      <div className="rounded-[14px] border border-dashed border-hairline bg-canvas p-5 text-[13px] text-muted">
        {entry.status === "declared"
          ? "This agent is declared only. It has never been executed on this console."
          : "This declaration has no runtime code attached, so it cannot run."}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-[14px] border border-caution-ink/20 bg-caution-tint px-4 py-3 text-[12px] text-caution-ink">
        <span className="font-semibold">Execution tracing not yet available.</span>{" "}
        The runtime computes this agent on each request and does not persist step-level records. The runs below are simulated examples for the MCI ground-stop scenario.
      </div>
      {runs.length === 0 ? (
        <p className="text-[13px] text-muted">No example runs include this agent.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-hairline rounded-[14px] border border-hairline bg-canvas">
          {runs.map((run) => {
            const step = run.steps.find((item) => item.actor === entry.id);
            return (
              <li key={run.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[13px]">
                <Link href={`/executions/${run.id}`} className="font-mono font-semibold text-primary hover:underline">{run.id}</Link>
                <span className="text-muted">{run.trigger}</span>
                <span className="font-mono text-[12px] text-ink">{step ? `${step.at} · ${step.state}` : "Not run"}</span>
                <StatusChip capability="simulated" />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
