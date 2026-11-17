import { deleteCustomAgent, updateCustomAgent } from "@/lib/agent-store";
import { isCustomAgentId } from "@/lib/custom-agents";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

function fail(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : fallback;
  return Response.json({ error: message }, { status: 400 });
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!isCustomAgentId(id)) return Response.json({ error: "That agent is not on this desk" }, { status: 404 });
    const body: unknown = await request.json();
    return Response.json({ agent: updateCustomAgent(id, body) });
  } catch (error) {
    return fail(error, "The agent could not be saved");
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!isCustomAgentId(id)) return Response.json({ error: "That agent is not on this desk" }, { status: 404 });
    deleteCustomAgent(id);
    return Response.json({ ok: true });
  } catch (error) {
    return fail(error, "The agent could not be removed");
  }
}
