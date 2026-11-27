import Link from "next/link";
import { Suspense } from "react";
import { AgentEditor } from "@/components/agents/agent-editor";
import { Breadcrumbs } from "@/components/backoffice/breadcrumbs";
import { AgentDependencies, AgentExecutions, AgentOverview, RuntimeConfiguration, capabilityOf } from "@/components/backoffice/agents/agent-detail";
import { StatusChip } from "@/components/backoffice/status-chip";
import { Tabs } from "@/components/backoffice/tabs";
import { SourcesFailed } from "@/components/desk/desk-states";
import { ConsoleShell } from "@/components/shell/console-shell";
import { AuthorityBadge } from "@/components/ui/autonomy-badge";
import { listAgentCatalog } from "@/lib/agent-catalog";
import { loadAgentEditorModels } from "@/lib/agent-store";
import { loadBackoffice } from "@/lib/backoffice-data";
import { mockConfiguration, mockExecutions } from "@/lib/mockups";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

function NotFound({ id }: { id: string }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 p-6">
      <Breadcrumbs items={[{ label: "Agents", href: "/agents" }, { label: id }]} />
      <h1 className="text-[24px] font-semibold text-ink">No agent with this id</h1>
      <p className="text-[13px] text-muted">{id} is not in the agent registry on this console.</p>
      <Link href="/agents" className="w-fit rounded-full bg-action px-4 py-1.5 text-[13px] font-semibold text-on-action">Back to agents</Link>
    </div>
  );
}

export default async function AgentDetailPage({ params }: Props) {
  const { id } = await params;
  try {
    const snapshot = loadBackoffice();
    const entry = snapshot.registry.find((item) => item.id === id);
    if (!entry) {
      return (
        <ConsoleShell active="agents" approvals={snapshot.conflicts.length}>
          <NotFound id={id} />
        </ConsoleShell>
      );
    }

    const catalog = listAgentCatalog();
    const record = catalog.find((item) => item.id === id) ?? null;
    const runs = mockExecutions().filter((run) => run.steps.some((step) => step.actor === id));
    const config = mockConfiguration();
    const isSeat = entry.kind === "seat";

    const configuration = (
      <div className="flex flex-col gap-5">
        {isSeat ? (
          <section className="flex flex-col gap-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">Profile configuration</h2>
            <p className="text-[12px] text-muted">
              Display name, role label, and rule text. Changing these does not change the specialist logic. Fields: {config.profileFields.join(", ")}.
            </p>
            <Suspense fallback={null}><AgentEditor
              agents={loadAgentEditorModels(snapshot.seed)}
              catalog={catalog}
              execution={snapshot.execution}
              approvals={snapshot.conflicts.length}
              graph={snapshot.graph}
              fixedId={id}
            /></Suspense>
          </section>
        ) : (
          <section className="flex flex-col gap-2 rounded-[14px] border border-hairline bg-canvas p-4">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">Profile configuration</h2>
            {entry.kind === "custom" ? (
              <p className="text-[13px] text-ink">
                This declaration is edited in Settings. Editing it does not start a runtime.{" "}
                <Link href="/settings#agents" className="font-semibold text-primary hover:underline">Edit declaration</Link>
              </p>
            ) : (
              <p className="text-[13px] text-muted">Not configured in current runtime. This agent has no profile overlay.</p>
            )}
          </section>
        )}
        <RuntimeConfiguration entry={entry} notConfigured={config.runtimeNotConfigured} />
      </div>
    );

    return (
      <ConsoleShell active="agents" approvals={snapshot.conflicts.length}>
        <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 lg:px-6">
          <Breadcrumbs items={[{ label: "Agents", href: "/agents" }, { label: entry.name }]} />
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[26px] font-semibold tracking-tight text-ink sm:text-[30px]">{entry.name}</h1>
                <StatusChip capability={capabilityOf(entry)} label={entry.status === "custom" && !entry.enabled ? "Off" : undefined} />
              </div>
              <p className="font-mono text-[12px] text-muted">{entry.id} · {entry.kind === "seat" ? "Seat on this desk" : entry.kind === "orchestrator" ? "Orchestrator" : entry.kind === "declared" ? "Declared in agent system file" : "Declared on this console"}</p>
              <p className="max-w-3xl text-[14px] text-ink">{entry.role}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {entry.authority ? <AuthorityBadge authority={entry.authority} /> : null}
              {entry.kind === "seat" ? (
                <Link href="/orchestration" className="rounded-full px-3 py-1.5 text-[12px] font-semibold text-primary hover:bg-surface">View in orchestration</Link>
              ) : null}
            </div>
          </header>

          <Tabs
            tabs={[
              { id: "overview", label: "Overview", content: <AgentOverview entry={entry} record={record} /> },
              { id: "configuration", label: "Configuration", content: configuration },
              { id: "dependencies", label: "Dependencies", content: <AgentDependencies id={id} graph={snapshot.graph} /> },
              { id: "executions", label: "Executions", content: <AgentExecutions entry={entry} runs={runs} /> },
            ]}
          />
        </div>
      </ConsoleShell>
    );
  } catch {
    return <SourcesFailed />;
  }
}
