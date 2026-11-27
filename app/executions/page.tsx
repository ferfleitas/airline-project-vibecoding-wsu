import { LiveEvaluation, RunTable, TracingNotice } from "@/components/backoffice/executions/execution-views";
import { Breadcrumbs } from "@/components/backoffice/breadcrumbs";
import { SourcesFailed } from "@/components/desk/desk-states";
import { ConsoleShell } from "@/components/shell/console-shell";
import { loadBackoffice } from "@/lib/backoffice-data";
import { mockExecutions, mockNotice } from "@/lib/mockups";

export const dynamic = "force-dynamic";

export default function ExecutionsPage() {
  try {
    const snapshot = loadBackoffice();
    const runs = mockExecutions();
    return (
      <ConsoleShell active="executions" approvals={snapshot.conflicts.length}>
        <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 lg:px-6">
          <Breadcrumbs items={[{ label: "Executions" }]} />
          <header>
            <p className="font-mono text-[11px] uppercase tracking-wider text-muted">AI control</p>
            <h1 className="text-[26px] font-semibold tracking-tight text-ink sm:text-[32px]">Executions</h1>
            <p className="mt-1 max-w-3xl text-[13px] text-muted">Decision and run summary for the MCI ground stop.</p>
          </header>
          <TracingNotice />
          <LiveEvaluation snapshot={snapshot} />
          <section className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-ink">Recent runs</h2>
              <p className="max-w-xl text-[12px] text-muted">{mockNotice()}</p>
            </div>
            <RunTable runs={runs} />
          </section>
        </div>
      </ConsoleShell>
    );
  } catch {
    return <SourcesFailed />;
  }
}
