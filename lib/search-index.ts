import { CHANNEL_OPTIONS, NOTIFICATION_OPTIONS, type ConsoleSettings } from "@/lib/console-settings";
import { AUTHORITY_LABEL, type AgentReport } from "@/lib/contract";
import type { CustomAgent } from "@/lib/custom-agents";
import type { ScheduleFile } from "@/lib/load-seed";
import type { OpenConflict } from "@/lib/open-conflicts";
import type { Orchestration } from "@/lib/orchestrate";
import { priorityName } from "@/lib/priority";
import type { RuleSummary, SeatContract, SeatId } from "@/lib/regulatory-engine";
import { SEARCH_KIND_LABEL, type SearchGroup, type SearchKind, type SearchResponse, type SearchResult } from "@/lib/search-types";

type Entry = SearchResult & {
  keys: string[];
  text: string[];
};

const MAX_QUERY = 80;
const GROUP_CAP: Partial<Record<SearchKind, number>> = { flight: 8 };
const DEFAULT_CAP = 6;
const GROUP_ORDER: SearchKind[] = ["page", "setting", "agent", "custom-agent", "option", "conflict", "rule", "flight", "channel"];

const PAGES: Entry[] = [
  page("overview", "Overview", "Operations brief for the MCI ground stop", "/", ["home", "brief", "dashboard", "inicio", "resumen"]),
  page("agents", "Agents", "Agent graph and seat profile editor", "/agents", ["graph", "editor", "seats", "agentes", "grafo"]),
  page("airport", "Airport", "MCI departure board, noon departures, departures by hour", "/airport", ["departures", "schedule", "board", "aeropuerto", "vuelos", "salidas"]),
  page("bank", "Departure bank", "Every MCI departure with priority filters", "/airport#bank", ["flights", "schedule", "table", "vuelos"]),
  page("approvals", "Approvals", "Decision room: open conflicts and the flight approval", "/desk", ["desk", "decision", "conflicts", "queue", "aprobaciones", "conflictos"]),
  page("orchestration", "Orchestration", "How the agents feed the orchestrator and the regulatory engine", "/orchestration", ["flow", "network", "graph", "orquestacion"]),
  page("executions", "Executions", "Decision and run summary, with tracing status", "/executions", ["runs", "history", "ejecuciones", "historial"]),
  page("audit", "Audit", "Changes and events on this console", "/audit", ["log", "history", "auditoria", "registro"]),
  page("configuration", "Configuration", "Profiles, runtime settings, and what is not configured", "/configuration", ["config", "governance", "runtime", "configuracion"]),
  page("settings", "Settings", "Appearance, agents, notifications, channels, export, local log", "/settings", ["preferences", "configuration", "ajustes", "configuracion"]),
];

const SETTINGS: Entry[] = [
  setting("appearance", "Appearance", "Light or dark theme", "/settings#appearance", ["theme", "dark", "light", "mode", "tema", "oscuro", "claro", "apariencia"]),
  setting("agents", "Agents settings", "Rename the five seats and declare new agents", "/settings#agents", ["seats", "declared", "custom", "add agent", "agentes"]),
  setting("notifications", "Notifications", "Local notices written to the console log", "/settings#notifications", ["notices", "alerts", "notificaciones", "avisos"]),
  ...NOTIFICATION_OPTIONS.map((item) => setting(
    `notice-${item.kind}`,
    `${item.label} notification`,
    "Notification switch",
    "/settings#notifications",
    ["notice", "alert"],
  )),
  setting("channels", "Communication channels", "Simulated email, phone, Slack, Teams, and Telegram", "/settings#channels", [
    ...CHANNEL_OPTIONS.map((item) => item.label),
    "contact",
    "canales",
  ]),
  setting("export", "Export", "Download a JSON export of the agents' shared state", "/settings#export", ["download", "json", "state", "exportar", "descargar"]),
  setting("log", "Local log", "Lines written to the console database", "/settings#log", ["history", "entries", "registro", "historial"]),
];

function page(id: string, title: string, subtitle: string, href: string, text: string[]): Entry {
  return { id: `page-${id}`, kind: "page", title, subtitle, href, keys: [id], text };
}

function setting(id: string, title: string, subtitle: string, href: string, text: string[]): Entry {
  return { id: `setting-${id}`, kind: "setting", title, subtitle, href, keys: [], text };
}

function normalize(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}

function words(value: string): string[] {
  return value.split(/[^a-z0-9]+/).filter((word) => word.length > 0);
}

function score(entry: Entry, query: string, tokens: string[]): number {
  const keys = entry.keys.map(normalize);
  if (keys.includes(query)) return 1000;
  const title = normalize(entry.title);
  if (title === query) return 900;
  if (keys.some((key) => key.startsWith(query))) return 800;
  if (title.startsWith(query)) return 700;
  if (words(title).some((word) => word.startsWith(query))) return 600;
  if (title.includes(query)) return 500;
  const haystack = normalize([entry.title, entry.subtitle, ...entry.keys, ...entry.text].join(" "));
  if (haystack.includes(query)) return 300;
  if (tokens.length > 1 && tokens.every((token) => haystack.includes(token))) {
    return 200 + tokens.filter((token) => title.includes(token)).length * 20;
  }
  return 0;
}

function seatName(reports: AgentReport[], id: string): string {
  return reports.find((report) => report.identity.id === id)?.identity.name ?? id;
}

function agentEntries(reports: AgentReport[], contract: (id: SeatId) => SeatContract, isSeat: (id: string) => id is SeatId): Entry[] {
  return reports.map((report) => {
    const id = report.identity.id;
    const ruleIds = isSeat(id) ? contract(id).ruleIds : [];
    return {
      id: `agent-${id}`,
      kind: "agent",
      title: report.identity.name,
      subtitle: `${report.identity.role} · ${AUTHORITY_LABEL[report.authority]}`,
      href: `/agents/${encodeURIComponent(id)}`,
      keys: [id],
      text: [...report.rules, report.finding, report.recommendation, report.humanCounterpart, ...ruleIds],
    };
  });
}

function orchestratorEntry(orchestration: Orchestration): Entry {
  const { identity } = orchestration;
  return {
    id: `agent-${identity.id}`,
    kind: "agent",
    title: identity.name,
    subtitle: `${identity.role} · ${AUTHORITY_LABEL[orchestration.authority]}`,
    href: `/agents/${encodeURIComponent(identity.id)}`,
    keys: [identity.id],
    text: [orchestration.mapLine, orchestration.humanCounterpart, "regulatory engine", "ranking"],
  };
}

function customAgentEntries(agents: CustomAgent[]): Entry[] {
  return agents.map((agent) => ({
    id: `custom-agent-${agent.id}`,
    kind: "custom-agent",
    title: agent.name,
    subtitle: `${agent.role} · ${AUTHORITY_LABEL[agent.authority]}${agent.enabled ? "" : " · Off"}`,
    href: `/settings?agent=${encodeURIComponent(agent.id)}#agents`,
    keys: [agent.id],
    text: [...agent.rules, agent.humanCounterpart, "declared agent"],
  }));
}

function flightEntries(schedule: ScheduleFile): Entry[] {
  return schedule.flights.map((flight) => {
    const priority = flight.priority ? ` · ${flight.priority}` : "";
    return {
      id: `flight-${flight.aircraftId}`,
      kind: "flight",
      title: `${flight.aircraftId} · MCI → ${flight.destinationCode}`,
      subtitle: `${flight.departDisplay} · ${flight.destinationRaw} · ${flight.aircraftType} · Crew ${flight.crew} · ${flight.passengers} pax${priority}`,
      href: `/airport?q=${encodeURIComponent(flight.aircraftId)}#bank`,
      keys: [flight.aircraftId, String(flight.number), flight.crew, flight.destinationCode],
      text: [`Row ${flight.number}`, flight.nextRaw, flight.priority ? priorityName(flight.priority) : ""],
    };
  });
}

function conflictEntries(conflicts: OpenConflict[]): Entry[] {
  return conflicts.map((conflict) => ({
    id: `conflict-${conflict.id}`,
    kind: "conflict",
    title: conflict.title,
    subtitle: `${conflict.scope} · ${conflict.summary}`,
    href: `/desk?conflict=${encodeURIComponent(conflict.id)}`,
    keys: [conflict.id],
    text: [conflict.detail, conflict.note ?? "", ...conflict.readings.map((reading) => reading.source)],
  }));
}

function optionEntries(orchestration: Orchestration): Entry[] {
  return orchestration.options.map((option) => ({
    id: `option-${option.id}`,
    kind: "option",
    title: option.title,
    subtitle: `${option.regulation.state}${option.visible ? "" : " · hidden"} · ${option.summary}`,
    href: `/desk?option=${encodeURIComponent(option.id)}`,
    keys: [option.id, ...option.id.split("-").slice(1)],
    text: [...option.creates, ...option.doesNotSolve, ...option.flags.map((flag) => flag.note), ...option.regulation.ruleIds],
  }));
}

function ruleEntries(rules: RuleSummary[], reports: AgentReport[]): Entry[] {
  return rules.map((rule) => {
    const owner = rule.seats.length > 0 ? rule.seats.map((seat) => seatName(reports, seat)).join(", ") : rule.ownerAgent.replace(/_/g, " ");
    return {
      id: `rule-${rule.id}`,
      kind: "rule",
      title: `${rule.id} · ${rule.area}`,
      subtitle: `${rule.source} · ${owner}`,
      href: rule.seats[0] ? `/agents/${encodeURIComponent(rule.seats[0])}` : "/desk",
      keys: [rule.id],
      text: [rule.type, rule.ownerAgent, ...rule.checks],
    };
  });
}

function channelEntries(settings: ConsoleSettings): Entry[] {
  return settings.channels.map((channel) => {
    const label = CHANNEL_OPTIONS.find((item) => item.kind === channel.kind)?.label ?? channel.kind;
    return {
      id: `channel-${channel.id}`,
      kind: "channel",
      title: channel.destination,
      subtitle: `${label} channel · ${channel.enabled ? "On" : "Off"}`,
      href: "/settings#channels",
      keys: [channel.destination],
      text: [label, channel.kind],
    };
  });
}

function failure(label: string, error: unknown): string {
  return `${label}: ${error instanceof Error ? error.message : "could not be read"}`;
}

async function collectEntries(warnings: string[]): Promise<Entry[]> {
  const entries: Entry[] = [...PAGES, ...SETTINGS];
  let reports: AgentReport[] = [];

  try {
    const store = await import("@/lib/agent-store");
    try {
      entries.push(...customAgentEntries(store.listCustomAgents()));
    } catch (error) {
      warnings.push(failure("Declared agents", error));
    }
    try {
      entries.push(...channelEntries(store.readSettings()));
    } catch (error) {
      warnings.push(failure("Channels", error));
    }

    try {
      const [{ loadSeed, loadSchedule }, { runAgents }, { orchestrate }, { openConflicts }, engine, profile] = await Promise.all([
        import("@/lib/load-seed"),
        import("@/lib/run-agents"),
        import("@/lib/orchestrate"),
        import("@/lib/open-conflicts"),
        import("@/lib/regulatory-engine"),
        import("@/lib/agent-profile"),
      ]);
      try {
        entries.push(...flightEntries(loadSchedule()));
      } catch (error) {
        warnings.push(failure("Schedule", error));
      }
      try {
        const seed = loadSeed();
        reports = store.applySavedProfiles(runAgents(seed));
        entries.push(...agentEntries(reports, engine.seatContract, profile.isSeatId));
        let denVisible = false;
        try {
          denVisible = store.readExecution().denVisible;
        } catch {
          denVisible = false;
        }
        const orchestration = orchestrate(seed, reports, denVisible);
        entries.push(orchestratorEntry(orchestration), ...optionEntries(orchestration), ...conflictEntries(openConflicts(seed)));
      } catch (error) {
        warnings.push(failure("Seed", error));
      }
      entries.push(...ruleEntries(engine.listRules(), reports));
    } catch (error) {
      warnings.push(failure("Sources", error));
    }
  } catch (error) {
    warnings.push(failure("Console database", error));
  }

  return entries;
}

function strip(entry: Entry): SearchResult {
  return { id: entry.id, kind: entry.kind, title: entry.title, subtitle: entry.subtitle, href: entry.href };
}

function group(kind: SearchKind, entries: Entry[]): SearchGroup {
  return { kind, label: SEARCH_KIND_LABEL[kind], results: entries.map(strip) };
}

export async function search(raw: string): Promise<SearchResponse> {
  const shown = raw.trim().slice(0, MAX_QUERY);
  const query = normalize(shown);
  const warnings: string[] = [];

  if (query.length === 0) {
    return { query: shown, groups: [group("page", PAGES), group("setting", SETTINGS.filter((entry) => !entry.id.startsWith("setting-notice-")))], warnings };
  }

  const entries = await collectEntries(warnings);
  const tokens = query.split(" ");
  const buckets = new Map<SearchKind, { entry: Entry; score: number; order: number }[]>();
  entries.forEach((entry, order) => {
    const value = score(entry, query, tokens);
    if (value === 0) return;
    const bucket = buckets.get(entry.kind) ?? [];
    bucket.push({ entry, score: value, order });
    buckets.set(entry.kind, bucket);
  });

  const ranked = GROUP_ORDER.flatMap((kind) => {
    const bucket = buckets.get(kind);
    if (!bucket || bucket.length === 0) return [];
    bucket.sort((a, b) => b.score - a.score || a.order - b.order);
    const cap = GROUP_CAP[kind] ?? DEFAULT_CAP;
    return [{ kind, top: bucket[0].score, entries: bucket.slice(0, cap).map((item) => item.entry) }];
  });
  ranked.sort((a, b) => b.top - a.top || GROUP_ORDER.indexOf(a.kind) - GROUP_ORDER.indexOf(b.kind));

  return { query: shown, groups: ranked.map((item) => group(item.kind, item.entries)), warnings };
}
