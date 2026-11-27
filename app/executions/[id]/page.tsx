import Link from "next/link";
import { Breadcrumbs } from "@/components/backoffice/breadcrumbs";
import { StatusChip } from "@/components/backoffice/status-chip";
import { Timeline, TracingNotice } from "@/components/backoffice/executions/execution-views";
import { SourcesFailed } from "@/components/desk/desk-states";
import { ConsoleShell } from "@/components/shell/console-shell";
import { loadBackoffice } from "@/lib/backoffice-data";
import { mockExecution } from "@/lib/mockups";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function ExecutionDetailPage({ params }: Props) {
  const { id } = await params;
  try {
    const snapshot = loadBackoffice();
    const run = mockExecution(id);
    return (
      <ConsoleShell active="executions" approvals={snapshot.conflicts.length}>
        <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-5 px-4 py-5 lg:px-6">
          <Breadcrumbs items={[{ label: "Executions", href: "/executions" }, { label: id }]} />
          {run ? (
            <>
              <header className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="font-mono text-[26px] font-semibold tracking-tight text-ink">Execution {run.id}</h1>
                  <p className="mt-1 text-[13px] text-muted">{run.trigger}</p>
                </div>
                <StatusChip capability="simulated" />
              </header>
              <TracingNotice />
              <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <div className="rounded-[12px] border border-hairline bg-canvas p-3">
                  <dt className="font-mono text-[11px] uppercase tracking-wide text-muted">Status</dt>
                  <dd className="mt-1 text-[14px] font-semibold text-ink">{run.status}</dd>
                </div>
                <div className="rounded-[12px] border border-hairline bg-canvas p-3">
                  <dt className="font-mono text-[11px] uppercase tracking-wide text-muted">Started (UTC)</dt>
                  <dd className="mt-1 font-mono text-[13px] text-ink">{run.startedAt.replace("T", " ").replace("Z", "")}</dd>
                </div>
                <div className="rounded-[12px] border border-hairline bg-canvas p-3">
                  <dt className="font-mono text-[11px] uppercase tracking-wide text-muted">Duration</dt>
                  <dd className="mt-1 text-[14px] text-muted">Not recorded</dd>
                </div>
                <div className="rounded-[12px] border border-hairline bg-canvas p-3">
                  <dt className="font-mono text-[11px] uppercase tracking-wide text-muted">Environment</dt>
                  <dd className="mt-1 text-[14px] text-ink">{run.environment}</dd>
                </div>
              </dl>
              <section className="rounded-[20px] border border-hairline bg-canvas p-5">
                <h2 className="mb-4 text-[11px] font-semibold uppercase tracking-wider text-muted">Timeline</h2>
                <Timeline run={run} />
              </section>
              <p className="text-[13px] text-ink"><span className="font-semibold">Outcome:</span> {run.outcome}</p>
            </>
          ) : (
            <div className="flex flex-col gap-3">
              <h1 className="text-[24px] font-semibold text-ink">No execution with this id</h1>
              <p className="text-[13px] text-muted">{id} is not in the example run history.</p>
              <Link href="/executions" className="w-fit rounded-full bg-action px-4 py-1.5 text-[13px] font-semibold text-on-action">Back to executions</Link>
            </div>
          )}
        </div>
      </ConsoleShell>
    );
  } catch {
    return <SourcesFailed />;
  }
}
