import { resetAgentDocument, saveAgentDocument } from "@/lib/agent-store";
import { isSeatId } from "@/lib/agent-profile";
import { loadSeed } from "@/lib/load-seed";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

function fail(error: unknown) {
  const message = error instanceof Error ? error.message : "The agent profile could not be saved";
  return Response.json({ error: message }, { status: 400 });
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!isSeatId(id)) return Response.json({ error: "That agent is not a seat on this desk" }, { status: 404 });
    const body: unknown = await request.json();
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return Response.json({ error: "Send a JSON object with documentText" }, { status: 400 });
    }
    const documentText = "documentText" in body ? body.documentText : undefined;
    if (typeof documentText !== "string") {
      return Response.json({ error: "documentText must be the agent JSON" }, { status: 400 });
    }
    const agent = saveAgentDocument(loadSeed(), id, documentText);
    return Response.json({ agent });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!isSeatId(id)) return Response.json({ error: "That agent is not a seat on this desk" }, { status: 404 });
    const agent = resetAgentDocument(loadSeed(), id);
    return Response.json({ agent });
  } catch (error) {
    return fail(error);
  }
}
