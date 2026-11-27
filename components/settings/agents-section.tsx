"use client";

import * as Switch from "@radix-ui/react-switch";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Icon } from "@/components/shell/icon";
import { AuthorityBadge } from "@/components/ui/autonomy-badge";
import { Button } from "@/components/ui/button";
import type { AgentEditorModel } from "@/lib/agent-profile";
import { stampDocument } from "@/lib/profile-text";
import type { SpecifiedAgent } from "@/lib/specified-agents";
import { AUTHORITY_LABEL } from "@/lib/contract";
import {
  CUSTOM_AUTHORITIES,
  isCustomAuthority,
  ORCHESTRATOR_NODE,
  type CustomAgent,
  type CustomAgentInput,
  type CustomAuthority,
} from "@/lib/custom-agents";

const inputClass = "h-9 rounded-lg bg-surface px-3 text-[13px] font-normal text-ink outline-none ring-primary-container focus:ring-1";
const areaClass = "rounded-lg bg-surface p-3 text-[13px] font-normal text-ink outline-none ring-primary-container focus:ring-1";
const labelClass = "flex flex-col gap-1 text-[12px] font-semibold text-muted";

function readError(body: unknown, fallback: string): string {
  if (typeof body === "object" && body !== null && "error" in body && typeof body.error === "string" && body.error.trim().length > 0) {
    return body.error;
  }
  return fallback;
}

function toLines(text: string): string[] {
  return text.split("\n").map((line) => line.trim()).filter((line) => line.length > 0);
}

function readAgent<T>(body: unknown): T | null {
  if (typeof body !== "object" || body === null || !("agent" in body)) return null;
  return (body as { agent: T }).agent;
}

export function AgentsSection({
  seats,
  custom,
  specified,
  strictRecommendOnly,
}: {
  seats: AgentEditorModel[] | null;
  custom: CustomAgent[];
  specified: SpecifiedAgent[];
  strictRecommendOnly: boolean;
}) {
  const [seatList, setSeatList] = useState(seats ?? []);
  const [customList, setCustomList] = useState(custom);
  const [adding, setAdding] = useState(false);
  const linkedAgent = useSearchParams().get("agent");
  const targets = [
    { id: ORCHESTRATOR_NODE, label: "Orchestrator" },
    ...seatList.map((seat) => ({ id: seat.id, label: seat.name })),
    ...customList.map((agent) => ({ id: agent.id, label: agent.name })),
  ];

  return (
    <section id="agents" className="scroll-mt-16 rounded-2xl bg-canvas p-4 shadow-sm" aria-labelledby="agents-title">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="agents-title" className="text-[15px] font-semibold text-ink">Agents</h2>
          <p className="mt-1 max-w-2xl text-[12px] text-muted">
            Rename a seat or add a declared agent.{" "}
            <Link href="/help#declared-agents" className="font-semibold text-primary hover:underline">Why a declared agent does not run</Link>
          </p>
        </div>
        <Link href="/agents" className="flex h-8 items-center gap-1 rounded-full px-3 text-[12px] font-semibold text-primary hover:bg-surface">
          <Icon name="hub" className="text-[16px]" />
          View graph
        </Link>
      </div>

      <h3 className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-muted">Seats on this desk</h3>
      {seats === null ? (
        <p className="mt-2 text-[13px] text-muted">The seats could not be loaded because the source files did not read.</p>
      ) : (
        <ul className="mt-2 flex flex-col gap-2">
          {seatList.map((seat) => (
            <SeatRow
              key={seat.id}
              seat={seat}
              linked={seat.id === linkedAgent}
              onSaved={(next) => setSeatList((current) => current.map((item) => (item.id === next.id ? next : item)))}
            />
          ))}
        </ul>
      )}

      <h3 className="mt-5 text-[11px] font-semibold uppercase tracking-wider text-muted">Specified, not built</h3>
      <p className="mt-1 text-[12px] text-muted">
        These agents are in the agent system file and do not run on this snapshot.
        {strictRecommendOnly ? " Strict recommend-only is on: agents prepare drafts and alerts, and an external write needs a human." : ""}
      </p>
      <ul className="mt-2 flex flex-col gap-2">
        {specified.map((agent) => (
          <li key={agent.id} className="rounded-xl border border-dashed border-hairline bg-surface px-3 py-2.5">
            <span className="flex items-center justify-between gap-2">
              <span className="truncate text-[13px] font-semibold text-ink">{agent.name}</span>
              {agent.authority ? <AuthorityBadge authority={agent.authority} /> : <span className="text-[11px] text-muted">No authority on this record</span>}
            </span>
            <span className="mt-0.5 block text-[12px] text-muted">{agent.objective || agent.id}</span>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">Declared agents</h3>
        {!adding ? (
          <Button type="button" className="h-8 px-3 text-[12px]" onClick={() => setAdding(true)}>
            <Icon name="add" className="text-[16px]" />
            Add agent
          </Button>
        ) : null}
      </div>

      {adding ? (
        <div className="mt-2 rounded-xl border border-hairline bg-surface p-3">
          <CustomAgentForm
            targets={targets}
            submitLabel="Add agent"
            onCancel={() => setAdding(false)}
            onSubmit={async (input) => {
              const response = await fetch("/api/custom-agents", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify(input),
              });
              const body: unknown = await response.json();
              const agent = readAgent<CustomAgent>(body);
              if (!response.ok || !agent) return readError(body, "The agent could not be added");
              setCustomList((current) => [...current, agent]);
              setAdding(false);
              return null;
            }}
          />
        </div>
      ) : null}

      {customList.length === 0 && !adding ? (
        <div className="mt-2 rounded-xl border border-dashed border-hairline px-4 py-6 text-center">
          <p className="text-[14px] font-semibold text-ink">No declared agents</p>
          <p className="mt-1 text-[12px] text-muted">Add one to sketch a department that is not in the agent system file.</p>
        </div>
      ) : (
        <ul className="mt-2 flex flex-col gap-2">
          {customList.map((agent) => (
            <CustomAgentRow
              key={agent.id}
              agent={agent}
              linked={agent.id === linkedAgent}
              targets={targets.filter((target) => target.id !== agent.id)}
              onSaved={(next) => setCustomList((current) => current.map((item) => (item.id === next.id ? next : item)))}
              onRemoved={() => setCustomList((current) => current
                .filter((item) => item.id !== agent.id)
                .map((item) => ({ ...item, connectsTo: item.connectsTo.filter((id) => id !== agent.id) })))}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function useLinkedOpen(linked: boolean) {
  const [open, setOpen] = useState(linked);
  const rowRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (!linked) return;
    setOpen(true);
    window.requestAnimationFrame(() => rowRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }, [linked]);

  return { open, setOpen, rowRef };
}

function SeatRow({ seat, linked, onSaved }: { seat: AgentEditorModel; linked: boolean; onSaved: (seat: AgentEditorModel) => void }) {
  const { open, setOpen, rowRef } = useLinkedOpen(linked);
  const [name, setName] = useState(seat.name);
  const [role, setRole] = useState(seat.role);
  const [rules, setRules] = useState(seat.rules.join("\n"));
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function load(next: AgentEditorModel) {
    setName(next.name);
    setRole(next.role);
    setRules(next.rules.join("\n"));
    onSaved(next);
  }

  async function send(method: "PUT" | "DELETE") {
    setError("");
    setPending(true);
    try {
      const response = await fetch(`/api/agents/${seat.id}`, method === "PUT"
        ? {
          method,
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ documentText: stampDocument(seat.documentText, { name, role, rules: toLines(rules) }) }),
        }
        : { method });
      const body: unknown = await response.json();
      const agent = readAgent<AgentEditorModel>(body);
      if (!response.ok || !agent) {
        setError(readError(body, "The profile could not be saved"));
        return;
      }
      load(agent);
    } catch {
      setError("The profile could not be saved");
    } finally {
      setPending(false);
    }
  }

  return (
    <li ref={rowRef} className="scroll-mt-16 rounded-xl border border-hairline bg-surface">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left"
      >
        <span className="min-w-0">
          <span className="flex items-center gap-2">
            <span className="truncate text-[13px] font-semibold text-ink">{seat.name}</span>
            {seat.customized ? <span className="rounded-full bg-primary-tint px-2 py-0.5 text-[10px] font-semibold text-primary">Customized</span> : null}
          </span>
          <span className="block truncate text-[12px] text-muted">{seat.role}</span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <AuthorityBadge authority={seat.authority} />
          <Icon name={open ? "expand_less" : "expand_more"} className="text-[18px] text-muted" />
        </span>
      </button>
      {open ? (
        <form
          className="flex flex-col gap-3 border-t border-hairline px-3 py-3"
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            void send("PUT");
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={labelClass}>
              Name
              <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} className={inputClass} />
            </label>
            <label className={labelClass}>
              Role
              <input value={role} onChange={(event) => setRole(event.target.value)} maxLength={160} className={inputClass} />
            </label>
          </div>
          <label className={labelClass}>
            Rules, one per line
            <textarea value={rules} onChange={(event) => setRules(event.target.value)} rows={5} className={areaClass} />
          </label>
          <p className="text-[11px] text-faint">Rule ids {seat.ruleIds.join(", ") || "none"} and the authority come from the regulatory contract and are not editable here.</p>
          {error ? <p className="rounded-xl bg-critical-tint px-3 py-2 text-[13px] text-critical-ink" role="alert">{error}</p> : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" className="h-8 px-3 text-[12px]" disabled={pending}>Save seat</Button>
            <Button type="button" variant="outline" className="h-8 px-3 text-[12px]" disabled={pending || !seat.customized} onClick={() => void send("DELETE")}>
              Reset to the file
            </Button>
            <Link href={`/agents/${seat.id}`} className="text-[12px] font-semibold text-primary">Edit the full JSON</Link>
          </div>
        </form>
      ) : null}
    </li>
  );
}

function CustomAgentRow({
  agent,
  linked,
  targets,
  onSaved,
  onRemoved,
}: {
  agent: CustomAgent;
  linked: boolean;
  targets: { id: string; label: string }[];
  onSaved: (agent: CustomAgent) => void;
  onRemoved: () => void;
}) {
  const { open, setOpen, rowRef } = useLinkedOpen(linked);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const connected = targets.filter((target) => agent.connectsTo.includes(target.id)).map((target) => target.label);

  async function remove() {
    setError("");
    setPending(true);
    try {
      const response = await fetch(`/api/custom-agents/${agent.id}`, { method: "DELETE" });
      const body: unknown = await response.json();
      if (!response.ok) {
        setError(readError(body, "The agent could not be removed"));
        return;
      }
      onRemoved();
    } catch {
      setError("The agent could not be removed");
    } finally {
      setPending(false);
    }
  }

  return (
    <li ref={rowRef} className="scroll-mt-16 rounded-xl border border-dashed border-hairline bg-surface">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left"
      >
        <span className="min-w-0">
          <span className="flex items-center gap-2">
            <Icon name="extension" className="text-[16px] text-primary" />
            <span className="truncate text-[13px] font-semibold text-ink">{agent.name}</span>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${agent.enabled ? "bg-success-tint text-success" : "bg-canvas text-muted"}`}>
              {agent.enabled ? "On" : "Off"}
            </span>
          </span>
          <span className="block truncate text-[12px] text-muted">
            {agent.role}{connected.length > 0 ? ` · connects to ${connected.join(", ")}` : ""}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <AuthorityBadge authority={agent.authority} />
          <Icon name={open ? "expand_less" : "expand_more"} className="text-[18px] text-muted" />
        </span>
      </button>
      {open ? (
        <div className="border-t border-dashed border-hairline px-3 py-3">
          <CustomAgentForm
            initial={agent}
            targets={targets}
            submitLabel="Save agent"
            onSubmit={async (input) => {
              const response = await fetch(`/api/custom-agents/${agent.id}`, {
                method: "PUT",
                headers: { "content-type": "application/json" },
                body: JSON.stringify(input),
              });
              const body: unknown = await response.json();
              const saved = readAgent<CustomAgent>(body);
              if (!response.ok || !saved) return readError(body, "The agent could not be saved");
              onSaved(saved);
              return null;
            }}
            extra={
              <button type="button" onClick={() => void remove()} disabled={pending} className="h-8 rounded-full px-3 text-[12px] font-semibold text-muted hover:text-critical-ink disabled:opacity-50">
                Remove
              </button>
            }
          />
          {error ? <p className="mt-2 rounded-xl bg-critical-tint px-3 py-2 text-[13px] text-critical-ink" role="alert">{error}</p> : null}
        </div>
      ) : null}
    </li>
  );
}

function CustomAgentForm({
  initial,
  targets,
  submitLabel,
  onSubmit,
  onCancel,
  extra,
}: {
  initial?: CustomAgent;
  targets: { id: string; label: string }[];
  submitLabel: string;
  onSubmit: (input: CustomAgentInput) => Promise<string | null>;
  onCancel?: () => void;
  extra?: ReactNode;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [role, setRole] = useState(initial?.role ?? "");
  const [authority, setAuthority] = useState<CustomAuthority>(initial?.authority ?? "soft_recommend");
  const [humanCounterpart, setHumanCounterpart] = useState(initial?.humanCounterpart ?? "");
  const [connectsTo, setConnectsTo] = useState<string[]>(initial?.connectsTo ?? [ORCHESTRATOR_NODE]);
  const [rules, setRules] = useState((initial?.rules ?? []).join("\n"));
  const [enabled, setEnabled] = useState(initial?.enabled ?? true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setPending(true);
    try {
      const failure = await onSubmit({ name, role, authority, humanCounterpart, connectsTo, rules: toLines(rules), enabled });
      if (failure) setError(failure);
      else if (initial) setNotice("Agent saved.");
    } catch {
      setError("The agent could not be saved");
    } finally {
      setPending(false);
    }
  }

  function toggleTarget(id: string, checked: boolean) {
    setConnectsTo((current) => (checked ? [...new Set([...current, id])] : current.filter((item) => item !== id)));
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          Name
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder="Finance" className={inputClass} required />
        </label>
        <label className={labelClass}>
          Role
          <input value={role} onChange={(event) => setRole(event.target.value)} maxLength={160} placeholder="Estimates the cost of each option" className={inputClass} required />
        </label>
        <label className={labelClass}>
          Authority
          <select
            value={authority}
            onChange={(event) => {
              if (isCustomAuthority(event.target.value)) setAuthority(event.target.value);
            }}
            className={inputClass}
          >
            {CUSTOM_AUTHORITIES.map((item) => <option key={item} value={item}>{AUTHORITY_LABEL[item]}</option>)}
          </select>
        </label>
        <label className={labelClass}>
          Human counterpart
          <input value={humanCounterpart} onChange={(event) => setHumanCounterpart(event.target.value)} maxLength={120} placeholder="Finance duty manager" className={inputClass} />
        </label>
      </div>
      <fieldset>
        <legend className="text-[12px] font-semibold text-muted">Connects to</legend>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {targets.map((target) => {
            const checked = connectsTo.includes(target.id);
            return (
              <label key={target.id} className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] ${checked ? "border-primary bg-primary-tint text-primary" : "border-hairline text-muted"}`}>
                <input type="checkbox" className="sr-only" checked={checked} onChange={(event) => toggleTarget(target.id, event.target.checked)} />
                {checked ? <Icon name="check" className="text-[14px]" /> : null}
                {target.label}
              </label>
            );
          })}
        </div>
      </fieldset>
      <label className={labelClass}>
        Rules, one per line
        <textarea value={rules} onChange={(event) => setRules(event.target.value)} rows={4} className={areaClass} placeholder="Never weighs cost above safety or legality." />
      </label>
      <div className="flex items-center justify-between gap-4 rounded-xl border border-hairline bg-canvas px-3 py-2">
        <span className="text-[13px] font-semibold text-ink">Enabled</span>
        <Switch.Root
          checked={enabled}
          onCheckedChange={setEnabled}
          aria-label="Enabled"
          className="relative h-6 w-11 shrink-0 rounded-full bg-surface-raised outline-none focus-visible:ring-2 focus-visible:ring-primary data-[state=checked]:bg-primary-container"
        >
          <Switch.Thumb className="block h-5 w-5 translate-x-0.5 rounded-full bg-canvas shadow-sm transition-transform data-[state=checked]:translate-x-5" />
        </Switch.Root>
      </div>
      {error ? <p className="rounded-xl bg-critical-tint px-3 py-2 text-[13px] text-critical-ink" role="alert">{error}</p> : null}
      {notice && !error ? <p className="text-[13px] text-success" role="status">{notice}</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" className="h-8 px-3 text-[12px]" disabled={pending || name.trim().length === 0 || role.trim().length === 0}>{submitLabel}</Button>
        {onCancel ? <Button type="button" variant="outline" className="h-8 px-3 text-[12px]" onClick={onCancel}>Cancel</Button> : null}
        {extra}
      </div>
    </form>
  );
}
