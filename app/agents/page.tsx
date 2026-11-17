import { Suspense } from "react";
import { AgentEditor } from "@/components/agents/agent-editor";
import { SourcesFailed } from "@/components/desk/desk-states";
import { listAgentCatalog } from "@/lib/agent-catalog";
import { buildAgentGraph } from "@/lib/agent-graph";
import { applySavedProfiles, listCustomAgents, loadAgentEditorModels, readExecution } from "@/lib/agent-store";
import { loadSeed } from "@/lib/load-seed";
import { openConflicts } from "@/lib/open-conflicts";
import { orchestrate } from "@/lib/orchestrate";
import { runAgents } from "@/lib/run-agents";

export const dynamic = "force-dynamic";

export default function AgentsPage() {
  try {
    const seed = loadSeed();
    const execution = readExecution();
    const reports = applySavedProfiles(runAgents(seed));
    const orchestration = orchestrate(seed, reports, execution.denVisible);
    const graph = buildAgentGraph(seed, reports, orchestration, execution, listCustomAgents());
    return (
      <Suspense fallback={null}>
        <AgentEditor
          agents={loadAgentEditorModels(seed)}
          catalog={listAgentCatalog()}
          execution={execution}
          approvals={openConflicts(seed).length}
          graph={graph}
        />
      </Suspense>
    );
  } catch {
    return <SourcesFailed />;
  }
}
