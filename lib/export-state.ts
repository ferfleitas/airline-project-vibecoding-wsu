import { applySavedProfiles, listSavedProfiles, readExecution } from "@/lib/agent-store";
import { EXPORT_KIND, type ConsoleExport } from "@/lib/export-shape";
import { loadSeed } from "@/lib/load-seed";
import { openConflicts } from "@/lib/open-conflicts";
import { orchestrate } from "@/lib/orchestrate";
import { rulesVersion, systemVersion } from "@/lib/regulatory-engine";
import { runAgents } from "@/lib/run-agents";

export function buildConsoleExport(): ConsoleExport {
  const seed = loadSeed();
  const execution = readExecution();
  const savedProfiles = listSavedProfiles();
  const customized = new Set(savedProfiles.map((profile) => profile.id));
  const reports = applySavedProfiles(runAgents(seed));
  const orchestration = orchestrate(seed, reports, execution.denVisible);

  return {
    kind: EXPORT_KIND,
    exportedAt: new Date().toISOString(),
    note: "Snapshot of this console. Synthetic classroom data. Not sent anywhere. Recording a choice does not book, send, or change the schedule.",
    versions: {
      rules: rulesVersion(),
      system: systemVersion(),
      seed: seed.manifest.seedVersion,
    },
    agents: reports.map((report) => ({
      id: report.identity.id,
      name: report.identity.name,
      role: report.identity.role,
      authority: report.authority,
      rules: report.rules,
      finding: report.finding,
      recommendation: report.recommendation,
      evidence: report.evidence,
      unknowns: report.unknowns,
      humanCounterpart: report.humanCounterpart,
      customized: customized.has(report.identity.id),
    })),
    orchestrator: {
      rankedOptionId: orchestration.rankedOptionId,
      options: orchestration.options.map((option) => ({
        id: option.id,
        title: option.title,
        visible: option.visible,
        recommended: option.recommended,
        regulatoryState: option.regulation.state,
        ranked: option.regulation.ranked,
        missingInputs: option.regulation.missingInputs,
      })),
      known: orchestration.known,
      unknowns: orchestration.unknowns,
    },
    conflicts: openConflicts(seed),
    execution,
    savedProfiles,
  };
}
