import { Suspense } from "react";
import { SettingsPanel } from "@/components/settings/settings-panel";
import { ConsoleShell } from "@/components/shell/console-shell";
import type { AgentEditorModel } from "@/lib/agent-profile";
import { listCustomAgents, loadAgentEditorModels, readSettings } from "@/lib/agent-store";
import { listSpecifiedAgents, strictRecommendOnly } from "@/lib/specified-agents";
import { loadSeed } from "@/lib/load-seed";
import { openConflicts } from "@/lib/open-conflicts";

export const dynamic = "force-dynamic";

function approvalCount(): number {
  try {
    return openConflicts(loadSeed()).length;
  } catch {
    return 0;
  }
}

function seatModels(): AgentEditorModel[] | null {
  try {
    return loadAgentEditorModels(loadSeed());
  } catch {
    return null;
  }
}

export default function SettingsPage() {
  const approvals = approvalCount();
  try {
    return (
      <Suspense fallback={null}>
        <SettingsPanel initial={readSettings()} approvals={approvals} seats={seatModels()} customAgents={listCustomAgents()} specified={listSpecifiedAgents()} strictRecommendOnly={strictRecommendOnly()} />
      </Suspense>
    );
  } catch {
    return (
      <ConsoleShell active="settings" approvals={approvals}>
        <p className="p-6 text-[13px] text-muted">Settings could not be read from the local console database.</p>
      </ConsoleShell>
    );
  }
}
