import { createCustomAgent, listCustomAgents } from "@/lib/agent-store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET() {
  try {
    return Response.json({ agents: listCustomAgents() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Agents could not be loaded";
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    return Response.json({ agent: createCustomAgent(body) }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The agent could not be added";
    return Response.json({ error: message }, { status: 400 });
  }
}
