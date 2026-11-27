import { readExecution, writeExecution } from "@/lib/agent-store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET() {
  try {
    return Response.json(readExecution());
  } catch (error) {
    const message = error instanceof Error ? error.message : "Runtime state could not be read";
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body: unknown = await request.json();
    // Pause is enforced here, not only in the UI: a paused desk cannot record a decision.
    if (typeof body === "object" && body !== null && !Array.isArray(body) && "decision" in body && body.decision !== null) {
      if (readExecution().paused) {
        return Response.json({ error: "Agents are paused. Resume them before recording a decision." }, { status: 409 });
      }
    }
    return Response.json(writeExecution(body));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Runtime state could not be saved";
    return Response.json({ error: message }, { status: 400 });
  }
}
