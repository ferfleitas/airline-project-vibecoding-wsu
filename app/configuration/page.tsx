import { ConfigurationView } from "@/components/backoffice/governance/governance-views";
import { Breadcrumbs } from "@/components/backoffice/breadcrumbs";
import { SourcesFailed } from "@/components/desk/desk-states";
import { ConsoleShell } from "@/components/shell/console-shell";
import { loadBackoffice } from "@/lib/backoffice-data";

export const dynamic = "force-dynamic";

export default function ConfigurationPage() {
  try {
    const snapshot = loadBackoffice();
    return (
      <ConsoleShell active="configuration" approvals={snapshot.conflicts.length}>
        <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-5 px-4 py-5 lg:px-6">
          <Breadcrumbs items={[{ label: "Governance" }, { label: "Configuration" }]} />
          <header>
            <p className="font-mono text-[11px] uppercase tracking-wider text-muted">Governance</p>
            <h1 className="text-[26px] font-semibold tracking-tight text-ink sm:text-[32px]">Configuration</h1>
            <p className="mt-1 max-w-3xl text-[13px] text-muted">Only settings that change runtime behavior are editable. Everything else is shown as not configured.</p>
          </header>
          <ConfigurationView snapshot={snapshot} />
        </div>
      </ConsoleShell>
    );
  } catch {
    return <SourcesFailed />;
  }
}
