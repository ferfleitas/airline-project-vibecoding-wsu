import { OrchestrationView } from "@/components/backoffice/orchestration/orchestration-view";
import { SourcesFailed } from "@/components/desk/desk-states";
import { ConsoleShell } from "@/components/shell/console-shell";
import { loadBackoffice } from "@/lib/backoffice-data";

export const dynamic = "force-dynamic";

export default function OrchestrationPage() {
  try {
    const snapshot = loadBackoffice();
    return (
      <ConsoleShell active="orchestration" approvals={snapshot.conflicts.length}>
        <OrchestrationView
          graph={snapshot.graph}
          rulesVersion={snapshot.orchestration.rulesVersion}
          systemVersion={snapshot.orchestration.systemVersion}
        />
      </ConsoleShell>
    );
  } catch {
    return <SourcesFailed />;
  }
}
