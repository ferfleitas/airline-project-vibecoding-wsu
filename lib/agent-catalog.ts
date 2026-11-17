import agentSystemFile from "@/disruption_agent_system_v2.json";
import type { Authority } from "@/lib/contract";

export type AgentCatalogStatus = "running" | "specified";

export type AgentCatalogInput = {
  source: string;
  maxAgeMin: number | null;
};

export type AgentCatalogAction = {
  name: string;
  autonomy: string;
};

export type AgentCatalogLine = {
  label: string;
  text: string;
};

export type AgentCatalogEntry = {
  id: string;
  fileId: string;
  name: string;
  status: AgentCatalogStatus;
  statusLabel: string;
  authority: Authority | null;
  authorityText: string;
  humanOwner: string;
  objective: string;
  scope: string;
  triggers: string[];
  inputs: AgentCatalogInput[];
  tools: string[];
  actions: AgentCatalogAction[];
  hardRules: string[];
  forbidden: string[];
  regulatoryRuleIds: string[];
  approvedChannels: string[];
  recipients: string[];
  policies: AgentCatalogLine[];
  channelNotes: AgentCatalogLine[];
  additionalRules: string[];
  failureMode: string;
};

const RUNNING_NODE: Record<string, string> = {
  weather_atc_feed: "weather-atc",
  dispatch_occ_subagent: "dispatch",
  crew_scheduling_agent: "crew",
  customer_service_agent: "passenger",
  maintenance_agent: "maintenance",
  orchestrator_agent: "orchestrator",
};

const RUNNING_ORDER = ["weather-atc", "dispatch", "crew", "passenger", "maintenance", "orchestrator"];

const SKIP_IDS = new Set(["crew_scheduling_subagent_ref"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function isAuthority(value: string): value is Authority {
  return value === "event_producer"
    || value === "hard_block"
    || value === "soft_recommend"
    || value === "coordinates"
    || value === "human_decides";
}

function authorityOf(value: unknown): { authority: Authority | null; text: string } {
  const raw = text(value);
  if (!raw) return { authority: null, text: "" };
  if (isAuthority(raw)) return { authority: raw, text: raw };
  const head = raw.split(/[;,\s]/)[0] ?? "";
  if (isAuthority(head)) return { authority: head, text: raw };
  return { authority: null, text: raw };
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const line = text(item);
    return line ? [line] : [];
  });
}

function inputsOf(value: unknown): AgentCatalogInput[] {
  if (!Array.isArray(value)) return [];
  const inputs: AgentCatalogInput[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const source = text(item.source);
    if (!source) continue;
    const age = item.max_age_min;
    const maxAgeMin = typeof age === "number" && Number.isFinite(age) ? age : null;
    inputs.push({ source, maxAgeMin });
  }
  return inputs;
}

function actionsOf(value: unknown): AgentCatalogAction[] {
  if (!Array.isArray(value)) return [];
  const actions: AgentCatalogAction[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const name = text(item.name);
    const autonomy = text(item.autonomy);
    if (!name && !autonomy) continue;
    actions.push({ name, autonomy });
  }
  return actions;
}

function pushLine(lines: AgentCatalogLine[], label: string, value: unknown) {
  const line = text(value);
  if (line) lines.push({ label, text: line });
}

function channelsOf(value: unknown): Pick<AgentCatalogEntry, "approvedChannels" | "recipients" | "policies" | "channelNotes"> {
  if (!isRecord(value)) {
    return { approvedChannels: [], recipients: [], policies: [], channelNotes: [] };
  }
  const human = isRecord(value.agent_to_human) ? value.agent_to_human : null;
  const policies: AgentCatalogLine[] = [];
  pushLine(policies, "Telegram", value.telegram_policy);
  pushLine(policies, "Email", value.email_policy);
  pushLine(policies, "SMS", value.sms_policy);
  const channelNotes: AgentCatalogLine[] = [];
  pushLine(channelNotes, "Machine", value.machine);
  pushLine(channelNotes, "Human", value.human);
  pushLine(channelNotes, "Never", value.never);
  return {
    approvedChannels: human ? stringList(human.approved_channels) : [],
    recipients: human ? stringList(human.recipients) : [],
    policies,
    channelNotes,
  };
}

function systemRoot(): Record<string, unknown> {
  if (!isRecord(agentSystemFile)) throw new Error("Agent system file is not an object");
  const root = agentSystemFile.disruption_agent_system;
  if (!isRecord(root)) throw new Error("disruption_agent_system is missing");
  return root;
}

function entryFrom(record: Record<string, unknown>): AgentCatalogEntry | null {
  const fileId = text(record.id);
  if (!fileId || SKIP_IDS.has(fileId)) return null;
  const runningId = RUNNING_NODE[fileId];
  const status: AgentCatalogStatus = runningId ? "running" : "specified";
  const authority = authorityOf(record.authority);
  return {
    id: runningId ?? fileId,
    fileId,
    name: text(record.name) || text(record.mirror) || fileId,
    status,
    statusLabel: status === "running" ? "Running on this snapshot" : "Specified, not in this run",
    authority: authority.authority,
    authorityText: authority.text,
    humanOwner: text(record.human_owner),
    objective: text(record.objective),
    scope: text(record.scope),
    triggers: stringList(record.triggers),
    inputs: inputsOf(record.inputs),
    tools: stringList(record.tools),
    actions: actionsOf(record.actions),
    hardRules: stringList(record.hard_rules),
    forbidden: stringList(record.forbidden),
    regulatoryRuleIds: stringList(record.regulatory_rules),
    ...channelsOf(record.communication_channels),
    additionalRules: stringList(record.additional_rules_v2_3),
    failureMode: text(record.failure_mode),
  };
}

function runningRank(id: string): number {
  const index = RUNNING_ORDER.indexOf(id);
  if (index < 0) throw new Error(`${id} is not a running agent`);
  return index;
}

function orderCatalog(entries: AgentCatalogEntry[]): AgentCatalogEntry[] {
  const running: AgentCatalogEntry[] = [];
  const specified: AgentCatalogEntry[] = [];
  for (const entry of entries) {
    if (RUNNING_ORDER.includes(entry.id)) running.push(entry);
    else specified.push(entry);
  }
  running.sort((a, b) => runningRank(a.id) - runningRank(b.id));
  return [...running, ...specified];
}

export function listAgentCatalog(): AgentCatalogEntry[] {
  const agents = systemRoot().agents;
  if (!Array.isArray(agents)) throw new Error("agents must be a list");
  const found: AgentCatalogEntry[] = [];
  const seen = new Set<string>();
  function add(record: Record<string, unknown>) {
    const entry = entryFrom(record);
    if (!entry || seen.has(entry.id)) return;
    seen.add(entry.id);
    found.push(entry);
  }
  for (const entry of agents) {
    if (!isRecord(entry)) continue;
    add(entry);
    if (!Array.isArray(entry.subagents)) continue;
    for (const sub of entry.subagents) {
      if (!isRecord(sub)) continue;
      add(sub);
    }
  }
  return orderCatalog(found);
}
