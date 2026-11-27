"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AgentGraph } from "@/components/agents/agent-graph";
import { AgentRecord } from "@/components/agents/agent-record";
import { ConsoleShell, useAgentsPaused } from "@/components/shell/console-shell";
import { Icon } from "@/components/shell/icon";
import { AuthorityBadge } from "@/components/ui/autonomy-badge";
import { Button } from "@/components/ui/button";
import type { AgentCatalogEntry } from "@/lib/agent-catalog";
import type { AgentGraph as Graph } from "@/lib/agent-graph";
import type { AgentEditorModel } from "@/lib/agent-profile";
import { stampDocument } from "@/lib/profile-text";
import { OPTION_TITLE, type ExecutionState } from "@/lib/execution-state";

type Draft = {
  name: string;
  role: string;
  documentText: string;
  updatedAt: string | null;
  customized: boolean;
  rules: string[];
  cannot: string[];
};

function draftFrom(agent: AgentEditorModel): Draft {
  return {
    name: agent.name,
    role: agent.role,
    documentText: agent.documentText,
    updatedAt: agent.updatedAt,
    customized: agent.customized,
    rules: agent.rules,
    cannot: agent.cannot,
  };
}

function formatSaved(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(date);
}

function sameDraft(a: Draft, b: Draft): boolean {
  return a.name === b.name && a.role === b.role && a.documentText === b.documentText;
}

function RunStatus({ decision }: { decision: string }) {
  const { paused } = useAgentsPaused();
  return (
    <div className="rounded-[16px] bg-command p-3 text-on-command">
      <p className="font-mono text-[11px] uppercase tracking-wider text-on-command/70">This run</p>
      <p className="mt-1 font-semibold">{paused ? "Agents paused" : "Agents running"}</p>
      <p className="mt-1 text-[12px] text-on-command/75">{decision}</p>
    </div>
  );
}

function stamp(text: string, name: string, role: string): string {
  return stampDocument(text, { name, role });
}

export function AgentEditor({
  agents,
  catalog,
  execution,
  approvals,
  graph,
  fixedId,
}: {
  agents: AgentEditorModel[];
  catalog: AgentCatalogEntry[];
  execution: ExecutionState;
  approvals: number;
  graph: Graph;
  /** When set, the editor is embedded in a detail page for this one seat: no nav, no graph, no shell. */
  fixedId?: string;
}) {
  const router = useRouter();
  const linkedAgent = useSearchParams().get("agent");
  const editorRef = useRef<HTMLDivElement>(null);
  const [selectedId, setSelectedId] = useState<string>(fixedId ?? agents[0]?.id ?? catalog[0]?.id ?? "weather-atc");
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() => Object.fromEntries(agents.map((agent) => [agent.id, draftFrom(agent)])));
  const [baselines, setBaselines] = useState<Record<string, Draft>>(() => Object.fromEntries(agents.map((agent) => [agent.id, draftFrom(agent)])));
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const seat = agents.find((agent) => agent.id === selectedId) ?? null;
  const entry = catalog.find((agent) => agent.id === selectedId) ?? null;
  const draft = seat ? drafts[seat.id] ?? draftFrom(seat) : null;
  const baseline = seat ? baselines[seat.id] ?? draftFrom(seat) : null;
  const dirty = draft !== null && baseline !== null && !sameDraft(draft, baseline);
  const decision = useMemo(() => {
    if (!execution.decision) return "No diversion is recorded.";
    return `${OPTION_TITLE[execution.decision.optionId]} at ${execution.decision.recordedAt}.`;
  }, [execution.decision]);
  const running = catalog.filter((agent) => agent.status === "running");
  const specified = catalog.filter((agent) => agent.status === "specified");

  useEffect(() => {
    if (!linkedAgent) return;
    const known = catalog.some((agent) => agent.id === linkedAgent) || agents.some((agent) => agent.id === linkedAgent);
    if (known) setSelectedId(linkedAgent);
    const target = known ? editorRef.current : document.getElementById("agent-graph");
    window.requestAnimationFrame(() => target?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, [linkedAgent, catalog, agents]);

  if (!entry && !seat) {
    return <ConsoleShell active="agents" approvals={approvals}><p className="p-6 text-[13px] text-muted">No agents are running.</p></ConsoleShell>;
  }

  function update(next: Partial<Draft>) {
    if (!seat) return;
    setDrafts((current) => {
      const previous = current[seat.id] ?? draftFrom(seat);
      return { ...current, [seat.id]: { ...previous, ...next } };
    });
  }

  function remember(agent: AgentEditorModel, message: string) {
    setDrafts((current) => ({ ...current, [agent.id]: draftFrom(agent) }));
    setBaselines((current) => ({ ...current, [agent.id]: draftFrom(agent) }));
    setNotice(message);
    router.refresh();
  }

  function openAgent(id: string) {
    const known = catalog.some((agent) => agent.id === id) || agents.some((agent) => agent.id === id);
    if (!known) return;
    setSelectedId(id);
    setError("");
    setNotice("");
    editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function save() {
    if (!draft || !seat) return;
    setSaving(true);
    setError("");
    setNotice("");
    const documentText = stamp(draft.documentText, draft.name, draft.role);
    try {
      const response = await fetch(`/api/agents/${seat.id}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ documentText }),
      });
      const body: unknown = await response.json();
      const agent = savedAgent(body);
      if (!response.ok || !agent) {
        setError(errorMessage(body, "The profile could not be saved"));
        return;
      }
      remember(agent, "Profile saved.");
    } catch {
      setError("The profile could not be saved");
    } finally {
      setSaving(false);
    }
  }

  async function reset() {
    if (!draft || !seat) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/agents/${seat.id}`, { method: "DELETE" });
      const body: unknown = await response.json();
      const agent = savedAgent(body);
      if (!response.ok || !agent) {
        setError(errorMessage(body, "The profile could not be reset"));
        return;
      }
      remember(agent, "Profile reset to the agent system file.");
    } catch {
      setError("The profile could not be reset");
    } finally {
      setSaving(false);
    }
  }

  const panel = (
        <div className="flex flex-col gap-3 text-[13px]">
          <RunStatus decision={decision} />
          <p className="text-[12px] text-muted">
            {seat ? (
              <>
                Name, role, and rules are saved on this console.{" "}
                <Link href="/help#agents" className="font-semibold text-primary hover:underline">Authority stays on the contract</Link>
              </>
            ) : (
              <>This record is read from the agent system file and is not edited here.</>
            )}
          </p>
          {seat ? <p className="text-[12px] text-muted">Human counterpart: {seat.humanCounterpart}</p> : null}
          {!seat && entry?.humanOwner ? <p className="text-[12px] text-muted">Human owner: {entry.humanOwner}</p> : null}
        </div>
  );

  const body = (
      <div className="mx-auto flex w-full max-w-[1720px] flex-col gap-5 px-4 py-5 lg:px-6">
        {fixedId ? null : (
        <header>
          <h1 className="text-[26px] font-semibold tracking-tight text-ink sm:text-[32px]">Agents</h1>
          <p className="mt-1 max-w-3xl text-[13px] text-muted">
            Every agent in the agent system file. Profiles for the five seats on this snapshot can be edited.{" "}
            <Link href="/help#agents" className="font-semibold text-primary hover:underline">What a saved profile changes</Link>
          </p>
        </header>
        )}
        {fixedId ? null : <AgentGraph graph={graph} focusId={linkedAgent} onOpenAgent={openAgent} />}
        <div ref={editorRef} className={`grid scroll-mt-16 items-start gap-4 ${fixedId ? "" : "lg:grid-cols-[240px_1fr]"}`}>
          {fixedId ? null : (
          <nav className="flex max-h-[70vh] flex-col gap-1 overflow-y-auto rounded-[20px] bg-canvas p-2 shadow-sm lg:sticky lg:top-16 lg:max-h-[calc(100vh-5rem)]">
            <AgentNav label="On this snapshot" entries={running} selectedId={selectedId} drafts={drafts} onSelect={(id) => { setSelectedId(id); setError(""); setNotice(""); }} />
            <AgentNav label="Not in this run" entries={specified} selectedId={selectedId} drafts={drafts} onSelect={(id) => { setSelectedId(id); setError(""); setNotice(""); }} />
          </nav>
          )}
          <section className="flex flex-col gap-4 rounded-[20px] bg-canvas p-4 shadow-sm">
            {entry ? <AgentRecord entry={entry} /> : null}
            {seat && draft ? (
            <div className={`flex flex-col gap-4 ${entry ? "border-t border-hairline pt-4" : ""}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">Profile on this console</h3>
                <p className="mt-1 text-[19px] font-semibold text-ink">{draft.name}</p>
                <p className="font-mono text-[12px] text-muted">Name in the agent system file: {seat.fileName}{draft.customized && draft.updatedAt ? ` · saved ${formatSaved(draft.updatedAt)}` : " · using the file"}</p>
              </div>
              <AuthorityBadge authority={seat.authority} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-[13px] font-semibold">
                Name
                <input
                  value={draft.name}
                  onChange={(event) => update({ name: event.target.value, documentText: stamp(draft.documentText, event.target.value, draft.role) })}
                  maxLength={80}
                  className="h-9 rounded-lg border border-hairline bg-surface px-3 font-normal text-ink"
                />
              </label>
              <label className="flex flex-col gap-1 text-[13px] font-semibold">
                Role
                <input
                  value={draft.role}
                  onChange={(event) => update({ role: event.target.value, documentText: stamp(draft.documentText, draft.name, event.target.value) })}
                  maxLength={160}
                  className="h-9 rounded-lg border border-hairline bg-surface px-3 font-normal text-ink"
                />
              </label>
            </div>
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">What this run decided</h3>
              <p className="mt-1 text-[13px]">{seat.recommendation}</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">Rules</h3>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-[13px]">
                  {draft.rules.map((rule, index) => <li key={`${index}-${rule}`}>{rule}</li>)}
                </ul>
              </div>
              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">Cannot</h3>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-[13px]">
                  {draft.cannot.map((line, index) => <li key={`${index}-${line}`}>{line}</li>)}
                </ul>
              </div>
            </div>
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">Finding</h3>
              <p className="mt-1 text-[13px] text-muted">{seat.finding}</p>
            </div>
            <label className="flex flex-col gap-1 text-[13px] font-semibold">
              Profile JSON
              <textarea
                value={draft.documentText}
                onChange={(event) => update({ documentText: event.target.value })}
                onBlur={() => {
                  try {
                    const parsed: unknown = JSON.parse(draft.documentText);
                    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return;
                    const record = Object.fromEntries(Object.entries(parsed));
                    const name = typeof record.name === "string" ? record.name : draft.name;
                    const role = typeof record.role === "string" ? record.role : draft.role;
                    update({ name, role });
                    setError("");
                  } catch {
                    setError("Agent JSON is not valid JSON");
                  }
                }}
                spellCheck={false}
                rows={16}
                className="rounded-xl border border-hairline bg-surface p-3 font-mono text-[12px] font-normal text-ink"
              />
            </label>
            {error ? <p className="rounded-xl bg-critical-tint px-3 py-2 text-[13px] text-critical-ink" role="alert">{error}</p> : null}
            {notice && !error ? <p className="text-[13px] text-success" role="status">{notice}</p> : null}
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" onClick={() => void save()} disabled={saving}>
                <Icon name="save" className="text-[16px]" />
                Save profile
              </Button>
              <Button type="button" variant="outline" onClick={() => void reset()} disabled={saving || !draft.customized}>
                Reset to the file
              </Button>
              {dirty ? <span className="text-[12px] text-muted">Unsaved changes</span> : null}
            </div>
            </div>
            ) : null}
          </section>
        </div>
      </div>
  );

  if (fixedId) return body;
  return (
    <ConsoleShell active="agents" approvals={approvals} inspector={panel}>
      {body}
    </ConsoleShell>
  );
}

function AgentNav({
  label,
  entries,
  selectedId,
  drafts,
  onSelect,
}: {
  label: string;
  entries: AgentCatalogEntry[];
  selectedId: string;
  drafts: Record<string, Draft>;
  onSelect: (id: string) => void;
}) {
  if (entries.length === 0) return null;
  return (
    <div className="flex flex-col gap-1">
      <p className="px-3 pb-1 pt-2 font-mono text-[11px] uppercase tracking-wider text-muted">{label}</p>
      {entries.map((agent) => {
        const current = agent.id === selectedId;
        const name = drafts[agent.id]?.name ?? agent.name;
        return (
          <button
            key={agent.id}
            type="button"
            aria-current={current ? "true" : undefined}
            onClick={() => onSelect(agent.id)}
            className={`rounded-[12px] px-3 py-2 text-left text-[13px] ${current ? "bg-primary-container font-semibold text-on-primary" : "text-on-surface hover:bg-surface"}`}
          >
            <span className="block">{name}</span>
            <span className={`block font-mono text-[11px] ${current ? "text-on-primary/80" : "text-muted"}`}>{agent.id}</span>
          </button>
        );
      })}
    </div>
  );
}

function savedAgent(body: unknown): AgentEditorModel | null {
  if (typeof body !== "object" || body === null || !("agent" in body)) return null;
  const record = Object.fromEntries(Object.entries(body));
  return isEditorModel(record.agent) ? record.agent : null;
}

function errorMessage(body: unknown, fallback: string): string {
  if (typeof body !== "object" || body === null || !("error" in body)) return fallback;
  const record = Object.fromEntries(Object.entries(body));
  return typeof record.error === "string" ? record.error : fallback;
}

function isEditorModel(value: unknown): value is AgentEditorModel {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const record = Object.fromEntries(Object.entries(value));
  return typeof record.id === "string"
    && typeof record.name === "string"
    && typeof record.role === "string"
    && typeof record.authority === "string"
    && typeof record.documentText === "string"
    && (typeof record.updatedAt === "string" || record.updatedAt === null)
    && typeof record.customized === "boolean"
    && typeof record.finding === "string"
    && typeof record.recommendation === "string"
    && typeof record.humanCounterpart === "string"
    && typeof record.fileName === "string"
    && Array.isArray(record.rules)
    && record.rules.every((item) => typeof item === "string")
    && Array.isArray(record.cannot)
    && record.cannot.every((item) => typeof item === "string")
    && Array.isArray(record.ruleIds)
    && Array.isArray(record.unknowns)
    && Array.isArray(record.evidence)
    && Array.isArray(record.inputs);
}
