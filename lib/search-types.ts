export const SEARCH_KINDS = ["page", "setting", "agent", "custom-agent", "flight", "conflict", "option", "rule", "channel"] as const;
export type SearchKind = (typeof SEARCH_KINDS)[number];

export const SEARCH_KIND_LABEL: Record<SearchKind, string> = {
  page: "Pages",
  setting: "Settings",
  agent: "Agents",
  "custom-agent": "Declared agents",
  flight: "Flights",
  conflict: "Approvals",
  option: "Desk options",
  rule: "Regulatory rules",
  channel: "Channels",
};

export const SEARCH_KIND_ICON: Record<SearchKind, string> = {
  page: "web",
  setting: "tune",
  agent: "smart_toy",
  "custom-agent": "extension",
  flight: "flight_takeoff",
  conflict: "report",
  option: "alt_route",
  rule: "gavel",
  channel: "forum",
};

export type SearchResult = {
  id: string;
  kind: SearchKind;
  title: string;
  subtitle: string;
  href: string;
};

export type SearchGroup = {
  kind: SearchKind;
  label: string;
  results: SearchResult[];
};

export type SearchResponse = {
  query: string;
  groups: SearchGroup[];
  warnings: string[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isSearchKind(value: unknown): value is SearchKind {
  return typeof value === "string" && SEARCH_KINDS.some((kind) => kind === value);
}

function readResult(value: unknown): SearchResult | null {
  if (!isRecord(value) || !isSearchKind(value.kind)) return null;
  const { id, title, subtitle, href } = value;
  if (typeof id !== "string" || typeof title !== "string" || typeof subtitle !== "string" || typeof href !== "string") return null;
  return { id, kind: value.kind, title, subtitle, href };
}

export function parseSearchResponse(value: unknown): SearchResponse | null {
  if (!isRecord(value) || typeof value.query !== "string" || !Array.isArray(value.groups)) return null;
  const groups: SearchGroup[] = [];
  for (const entry of value.groups) {
    if (!isRecord(entry) || !isSearchKind(entry.kind) || !Array.isArray(entry.results)) continue;
    const results = entry.results.map(readResult).filter((item): item is SearchResult => item !== null);
    if (results.length > 0) groups.push({ kind: entry.kind, label: SEARCH_KIND_LABEL[entry.kind], results });
  }
  const warnings = Array.isArray(value.warnings) ? value.warnings.filter((item): item is string => typeof item === "string") : [];
  return { query: value.query, groups, warnings };
}
