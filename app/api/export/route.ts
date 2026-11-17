import { buildConsoleExport } from "@/lib/export-state";
import { exportFileName } from "@/lib/export-shape";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET() {
  try {
    const snapshot = buildConsoleExport();
    return new Response(JSON.stringify(snapshot, null, 2), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="${exportFileName(snapshot.exportedAt)}"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The shared state could not be exported";
    return Response.json({ error: message }, { status: 500 });
  }
}
