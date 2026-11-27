import { AgentTable } from "@/components/backoffice/agents/agent-table";
import { StatusChip } from "@/components/backoffice/status-chip";
import { ConsoleShell } from "@/components/shell/console-shell";
import { SourcesFailed } from "@/components/desk/desk-states";
import { loadBackoffice } from "@/lib/backoffice-data";

export const dynamic = "force-dynamic";

export default function AgentsPage() {
  try {
    const snapshot = loadBackoffice();
    const runtime = snapshot.registry.filter((entry) => entry.status === "runtime").length;
    const declared = snapshot.registry.filter((entry) => entry.status === "declared").length;
    return (
      <ConsoleShell active="agents" approvals={snapshot.conflicts.length}>
        <div className="mx-auto flex w-full max-w-[1720px] flex-col gap-5 px-4 py-5 lg:px-6">
          <header className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-muted">AI control</p>
              <h1 className="text-[26px] font-semibold tracking-tight text-ink sm:text-[32px]">Agents</h1>
              <p className="mt-1 max-w-3xl text-[13px] text-muted">
                {runtime} agents execute in this app. {declared} are declared in the agent system file and do not run here.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusChip capability="runtime" />
              <StatusChip capability="declared" />
              <StatusChip capability="custom" />
            </div>
          </header>
          <AgentTable entries={snapshot.registry} />
        </div>
      </ConsoleShell>
    );
  } catch {
    return <SourcesFailed />;
  }
}
