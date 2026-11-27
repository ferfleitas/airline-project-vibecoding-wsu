import { StatusChip, type Capability } from "@/components/backoffice/status-chip";
import type { RegistryEntry } from "@/lib/agent-registry";
import type { Orchestration } from "@/lib/orchestrate";
import { mockScenario } from "@/lib/mockups";

const LEGEND: { capability: Capability; label: string; text: string }[] = [
  { capability: "runtime", label: "Runtime", text: "Implemented and executed by this app." },
  { capability: "declared", label: "Declared", text: "In the agent system file. Not executed." },
  { capability: "simulated", label: "Simulated", text: "Scenario and example data. Nothing was sent." },
  { capability: "unavailable", label: "Unavailable", text: "Not collected by the current runtime." },
];

function Counter({ value, label, note }: { value: string | number; label: string; note: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-[14px] border border-hairline bg-canvas px-4 py-3">
      <span className="font-mono text-[24px] font-semibold leading-none text-ink">{value}</span>
      <span className="text-[13px] font-semibold text-ink">{label}</span>
      <span className="text-[11px] text-muted">{note}</span>
    </div>
  );
}

export function ControlStrip({
  registry,
  orchestration,
  reportCount,
}: {
  registry: RegistryEntry[];
  orchestration: Orchestration;
  reportCount: number;
}) {
  const runtime = registry.filter((entry) => entry.status === "runtime").length;
  const declared = registry.filter((entry) => entry.status === "declared").length;
  const custom = registry.filter((entry) => entry.status === "custom").length;
  const blocking = orchestration.options
    .filter((option) => option.visible)
    .reduce((sum, option) => sum + option.regulation.findings.filter((finding) => finding.state === "NONCOMPLIANT").length, 0);
  const operational = reportCount > 0 && orchestration.options.length > 0;
  const scenario = mockScenario();

  return (
    <section aria-label="Control center status" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={operational ? "h-2.5 w-2.5 rounded-full bg-success" : "h-2.5 w-2.5 rounded-full bg-critical"} aria-hidden="true" />
          <span className="text-[13px] font-semibold text-ink">System status: {operational ? "Operational" : "Degraded"}</span>
          <span className="font-mono text-[11px] text-muted">· computed from this request</span>
        </div>
        <ul className="flex flex-wrap items-center gap-3 text-[11px] text-muted" aria-label="Capability legend">
          {LEGEND.map((item) => (
            <li key={item.capability} className="flex items-center gap-1.5" title={item.text}>
              <StatusChip capability={item.capability} label={item.label} />
            </li>
          ))}
        </ul>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Counter value={runtime} label="Runtime agents" note="Executed on every request" />
        <Counter value={declared} label="Declared agents" note={`Not executed${custom ? `. ${custom} declared on this console` : ""}`} />
        <Counter value={1} label="Active scenario" note={`${scenario.title} · ${scenario.status}`} />
        <Counter value={blocking} label="Blocking findings" note="NONCOMPLIANT on options shown" />
      </div>
    </section>
  );
}
