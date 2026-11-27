import { buildAgentGraph, type AgentGraph } from "@/lib/agent-graph";
import { buildRegistry, type RegistryEntry } from "@/lib/agent-registry";
import { applySavedProfiles, listCustomAgents, listSavedProfiles, readExecution } from "@/lib/agent-store";
import type { AgentReport } from "@/lib/contract";
import type { ExecutionState } from "@/lib/execution-state";
import { loadSeed } from "@/lib/load-seed";
import { openConflicts, type OpenConflict } from "@/lib/open-conflicts";
import { orchestrate, type Orchestration } from "@/lib/orchestrate";
import { runAgents } from "@/lib/run-agents";
import type { DeskSeed } from "@/lib/seed-types";

/** Everything the backoffice pages need, computed once per request from live sources. */
export type BackofficeSnapshot = {
  seed: DeskSeed;
  reports: AgentReport[];
  orchestration: Orchestration;
  execution: ExecutionState;
  registry: RegistryEntry[];
  graph: AgentGraph;
  conflicts: OpenConflict[];
};

export function loadBackoffice(): BackofficeSnapshot {
  const seed = loadSeed();
  const execution = readExecution();
  const reports = applySavedProfiles(runAgents(seed));
  const orchestration = orchestrate(seed, reports, execution.denVisible);
  const custom = listCustomAgents();
  const registry = buildRegistry({ reports, saved: listSavedProfiles(), custom });
  const graph = buildAgentGraph(seed, reports, orchestration, execution, custom);
  const conflicts = openConflicts(seed);
  return { seed, reports, orchestration, execution, registry, graph, conflicts };
}
