import { readSettings, updateSettings } from "@/lib/agent-store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET() {
  try {
    return Response.json(readSettings());
  } catch (error) {
    const message = error instanceof Error ? error.message : "Settings could not be read";
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body: unknown = await request.json();
    return Response.json(updateSettings(body));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Settings could not be saved";
    return Response.json({ error: message }, { status: 400 });
  }
}
