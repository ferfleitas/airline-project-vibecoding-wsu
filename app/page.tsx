import { OperationsBrief } from "@/components/landing/operations-brief";
import { SourcesFailed } from "@/components/desk/desk-states";
import { applySavedProfiles } from "@/lib/agent-store";
import { loadSeed } from "@/lib/load-seed";
import { orchestrate } from "@/lib/orchestrate";
import { runAgents } from "@/lib/run-agents";

export const dynamic = "force-dynamic";

export default function HomePage() {
  try {
    const seed = loadSeed();
    const reports = applySavedProfiles(runAgents(seed));
    const orchestration = orchestrate(seed, reports, false);
    return <OperationsBrief seed={seed} reports={reports} orchestration={orchestration} />;
  } catch {
    return <SourcesFailed />;
  }
}
