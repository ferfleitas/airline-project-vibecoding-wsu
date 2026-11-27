import Link from "next/link";
import { StatusChip } from "@/components/backoffice/status-chip";
import { Icon } from "@/components/shell/icon";
import type { BackofficeSnapshot } from "@/lib/backoffice-data";
import { OPTION_TITLE } from "@/lib/execution-state";
import type { MockExecution } from "@/lib/mockups";
import { cn } from "@/lib/utils";

export function TracingNotice() {
  return (
    <div className="flex items-start gap-3 rounded-[14px] border border-caution-ink/20 bg-caution-tint px-4 py-3 text-[13px] text-caution-ink">
      <Icon name="info" className="mt-0.5 text-[18px]" />
      <div>
        <p className="font-semibold">Execution tracing: not yet available</p>
        <p className="mt-0.5 text-[12px] text-caution-ink/85">
          The current runtime does not persist step-level execution telemetry. No latency, token usage, cost, retries, or API calls are recorded. The example runs below are simulated for the MCI ground-stop scenario.
        </p>
      </div>
    </div>
  );
}

export function LiveEvaluation({ snapshot }: { snapshot: BackofficeSnapshot }) {
  const { orchestration, reports, execution } = snapshot;
  return (
    <section className="flex flex-col gap-4 rounded-[20px] border border-hairline bg-canvas p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">Current evaluation</h2>
          <p className="mt-1 text-[15px] font-semibold text-ink">MCI ground stop · this request</p>
        </div>
        <StatusChip capability="runtime" label="Computed live" />
      </div>

      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-[12px] bg-surface p-3">
          <dt className="font-mono text-[11px] uppercase tracking-wide text-muted">Seat reports</dt>
          <dd className="mt-1 font-mono text-[20px] font-semibold text-ink">{reports.length}</dd>
        </div>
        <div className="rounded-[12px] bg-surface p-3">
          <dt className="font-mono text-[11px] uppercase tracking-wide text-muted">Options on board</dt>
          <dd className="mt-1 font-mono text-[20px] font-semibold text-ink">{orchestration.options.filter((item) => item.visible).length}</dd>
        </div>
        <div className="rounded-[12px] bg-surface p-3">
          <dt className="font-mono text-[11px] uppercase tracking-wide text-muted">Ranked option</dt>
          <dd className="mt-1 text-[14px] font-semibold text-ink">{orchestration.rankedOptionId ? OPTION_TITLE[orchestration.rankedOptionId] : "None ranked"}</dd>
        </div>
        <div className="rounded-[12px] bg-surface p-3">
          <dt className="font-mono text-[11px] uppercase tracking-wide text-muted">Open conflicts</dt>
          <dd className="mt-1 font-mono text-[20px] font-semibold text-ink">{orchestration.conflicts.length}</dd>
        </div>
      </dl>

      <ul className="flex flex-col divide-y divide-hairline rounded-[12px] border border-hairline">
        {orchestration.options.map((option) => (
          <li key={option.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-[13px]">
            <span className={cn("font-semibold", !option.visible && "text-muted")}>{option.title}</span>
            <span className="flex items-center gap-2">
              {option.visible ? null : <span className="text-[12px] text-muted">Not on the board</span>}
              <span className="font-mono text-[12px] text-muted">{option.regulation.state}</span>
            </span>
          </li>
        ))}
      </ul>

      <div className="rounded-[12px] bg-surface p-3 text-[13px]">
        <p className="font-mono text-[11px] uppercase tracking-wide text-muted">Recorded decision</p>
        {execution.decision ? (
          <p className="mt-1 text-ink">
            {OPTION_TITLE[execution.decision.optionId]} at {execution.decision.recordedAt}. Only the latest decision is kept; earlier ones are overwritten.
          </p>
        ) : (
          <p className="mt-1 text-muted">Awaiting a decision. Recording is blocked while agents are paused.</p>
        )}
        <Link href="/desk" className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-primary hover:underline">
          Open Decision Room <Icon name="arrow_forward" className="text-[14px]" />
        </Link>
      </div>
    </section>
  );
}

export function RunTable({ runs }: { runs: MockExecution[] }) {
  return (
    <div className="overflow-x-auto rounded-[16px] border border-hairline bg-canvas">
      <table className="w-full min-w-[720px] border-collapse text-left text-[13px]">
        <thead className="bg-surface text-[11px] font-semibold uppercase tracking-wider text-muted">
          <tr>
            <th className="px-3 py-2">Execution</th>
            <th className="px-3 py-2">Started (UTC)</th>
            <th className="px-3 py-2">Trigger</th>
            <th className="px-3 py-2">Status</th>
            <th className="px-3 py-2">Outcome</th>
            <th className="px-3 py-2">Source</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((run) => (
            <tr key={run.id} className="border-t border-hairline hover:bg-surface">
              <td className="px-3 py-2.5">
                <Link href={`/executions/${run.id}`} className="font-mono font-semibold text-primary hover:underline">{run.id}</Link>
              </td>
              <td className="px-3 py-2.5 font-mono text-[12px] text-muted">{run.startedAt.replace("T", " ").replace("Z", "")}</td>
              <td className="px-3 py-2.5">{run.trigger}</td>
              <td className="px-3 py-2.5 text-[12px] font-semibold text-ink">{run.status}</td>
              <td className="px-3 py-2.5 text-[12px] text-muted">{run.outcome}</td>
              <td className="px-3 py-2.5"><StatusChip capability="simulated" /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const STATE_STYLE: Record<string, string> = {
  Completed: "bg-success-tint text-success",
  Evaluated: "bg-primary-tint text-primary",
  Pending: "bg-caution-tint text-caution-ink",
  "Not run": "bg-surface-raised text-muted",
  Stopped: "bg-critical-tint text-critical-ink",
};

export function Timeline({ run }: { run: MockExecution }) {
  return (
    <ol className="relative flex flex-col gap-0 border-l border-hairline pl-5">
      {run.steps.map((step, index) => (
        <li key={`${index}-${step.label}`} className="relative flex flex-col gap-0.5 pb-4 last:pb-0">
          <span className="absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full border-2 border-canvas bg-primary" aria-hidden="true" />
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[12px] text-muted">{step.at}</span>
            <span className="text-[13px] font-semibold text-ink">{step.label}</span>
            <span className={cn("rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold", STATE_STYLE[step.state] ?? "bg-surface-raised text-muted")}>{step.state}</span>
          </div>
          <span className="font-mono text-[11px] text-muted">actor: {step.actor}</span>
        </li>
      ))}
    </ol>
  );
}
