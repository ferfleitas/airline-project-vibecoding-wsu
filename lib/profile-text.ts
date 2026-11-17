/** Writes fields into a profile JSON string. Leaves the text alone when it is not a JSON object. */
export function stampDocument(text: string, fields: { name?: string; role?: string; rules?: string[] }): string {
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return text;
    const next: Record<string, unknown> = { ...parsed };
    if (fields.name !== undefined) next.name = fields.name;
    if (fields.role !== undefined) next.role = fields.role;
    if (fields.rules !== undefined) next.rules = fields.rules;
    return JSON.stringify(next, null, 2);
  } catch {
    return text;
  }
}
