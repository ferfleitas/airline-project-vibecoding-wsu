import { search } from "@/lib/search-index";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q") ?? "";
  try {
    return Response.json(await search(query));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Search could not run";
    return Response.json({ error: message }, { status: 500 });
  }
}
