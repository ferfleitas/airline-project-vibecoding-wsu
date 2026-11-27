export function fail(status: number, message: string): Response {
  return Response.json({ error: message }, { status });
}

export async function readObject(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
    return Object.fromEntries(Object.entries(body));
  } catch {
    return null;
  }
}

export function errorText(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}
