import { loadSeed } from "@/lib/load-seed";

export const dynamic = "force-dynamic";

export function GET() {
  try {
    const seed = loadSeed();
    if (seed.a31.conflicts.length === 0) {
      return Response.json({ status: "empty" });
    }
    return Response.json({ status: "ok", seed });
  } catch {
    return Response.json(
      {
        status: "failed",
        message: "Sources failed to load. The desk will not invent an A31 position, load, or fuel figure.",
      },
      { status: 500 },
    );
  }
}
