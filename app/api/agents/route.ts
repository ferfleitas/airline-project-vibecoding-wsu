import { loadAgentEditorModels, readExecution } from "@/lib/agent-store";
import { loadSeed } from "@/lib/load-seed";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET() {
  try {
    const seed = loadSeed();
    return Response.json({
      agents: loadAgentEditorModels(seed),
      execution: readExecution(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Agents could not be loaded";
    return Response.json({ error: message }, { status: 500 });
  }
}
