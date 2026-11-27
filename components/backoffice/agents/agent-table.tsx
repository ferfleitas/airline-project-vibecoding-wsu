"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/shell/icon";
import { AuthorityBadge } from "@/components/ui/autonomy-badge";
import { StatusChip, type Capability } from "@/components/backoffice/status-chip";
import { AUTHORITY_LABEL, type Authority } from "@/lib/contract";
import type { RegistryEntry } from "@/lib/agent-registry";
import { cn } from "@/lib/utils";

type SortKey = "name" | "status" | "authority";
type StatusFilter = "all" | "runtime" | "declared" | "custom";

const AUTHORITY_ORDER: Authority[] = ["hard_block", "soft_recommend", "event_producer", "coordinates", "human_decides"];

function capabilityOf(entry: RegistryEntry): Capability {
  if (entry.status === "runtime") return "runtime";
  if (entry.status === "declared") return "declared";
  return "custom";
}

function lastRunText(entry: RegistryEntry): string {
  if (entry.status === "runtime") return "Not recorded";
  return "Never executed";
}

export function AgentTable({ entries }: { entries: RegistryEntry[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [authority, setAuthority] = useState<Authority | "all">("all");
  const [sort, setSort] = useState<SortKey>("status");

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = entries.filter((entry) => {
      if (status !== "all" && entry.status !== status) return false;
      if (authority !== "all" && entry.authority !== authority) return false;
      if (!needle) return true;
      return [entry.name, entry.id, entry.role, entry.implementation].some((value) => value.toLowerCase().includes(needle));
    });
    const rank = (entry: RegistryEntry) => (entry.status === "runtime" ? 0 : entry.status === "declared" ? 1 : 2);
    return [...filtered].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "authority") {
        const ai = a.authority ? AUTHORITY_ORDER.indexOf(a.authority) : 99;
        const bi = b.authority ? AUTHORITY_ORDER.indexOf(b.authority) : 99;
        return ai - bi || a.name.localeCompare(b.name);
      }
      return rank(a) - rank(b) || a.name.localeCompare(b.name);
    });
  }, [entries, query, status, authority, sort]);

  const counts = {
    runtime: entries.filter((entry) => entry.status === "runtime").length,
    declared: entries.filter((entry) => entry.status === "declared").length,
    custom: entries.filter((entry) => entry.status === "custom").length,
  };

  return (
    <section className="flex flex-col gap-3" aria-label="Agent list">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex h-9 min-w-[220px] flex-1 items-center gap-2 rounded-lg border border-hairline bg-canvas px-3 text-[13px] focus-within:ring-2 focus-within:ring-primary/40">
          <Icon name="search" className="text-[18px] text-muted" />
          <span className="sr-only">Search agents</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name, id, role"
            className="w-full bg-transparent text-ink outline-none placeholder:text-muted"
          />
        </label>
        <Segmented
          label="Status"
          value={status}
          onChange={(value) => setStatus(value as StatusFilter)}
          options={[
            { value: "all", label: `All ${entries.length}` },
            { value: "runtime", label: `Runtime ${counts.runtime}` },
            { value: "declared", label: `Declared ${counts.declared}` },
            { value: "custom", label: `Console ${counts.custom}` },
          ]}
        />
        <label className="flex h-9 items-center gap-2 rounded-lg border border-hairline bg-canvas px-2 text-[12px] text-muted">
          Authority
          <select
            value={authority}
            onChange={(event) => setAuthority(event.target.value as Authority | "all")}
            className="bg-transparent text-[13px] text-ink outline-none"
          >
            <option value="all">Any</option>
            {AUTHORITY_ORDER.map((value) => <option key={value} value={value}>{AUTHORITY_LABEL[value]}</option>)}
          </select>
        </label>
        <label className="flex h-9 items-center gap-2 rounded-lg border border-hairline bg-canvas px-2 text-[12px] text-muted">
          Sort
          <select value={sort} onChange={(event) => setSort(event.target.value as SortKey)} className="bg-transparent text-[13px] text-ink outline-none">
            <option value="status">Status</option>
            <option value="name">Name</option>
            <option value="authority">Authority</option>
          </select>
        </label>
      </div>

      <p className="font-mono text-[12px] text-muted" aria-live="polite">{rows.length} of {entries.length} shown</p>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-hairline bg-canvas p-6 text-center text-[13px] text-muted">
          No agent matches these filters.
        </div>
      ) : null}

      <div className="hidden overflow-x-auto rounded-[16px] border border-hairline bg-canvas md:block">
        <table className="w-full min-w-[860px] border-collapse text-left text-[13px]">
          <thead className="bg-surface text-[11px] font-semibold uppercase tracking-wider text-muted">
            <tr>
              <th className="px-3 py-2">Agent</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Authority</th>
              <th className="px-3 py-2">Inputs</th>
              <th className="px-3 py-2">Last run</th>
              <th className="px-3 py-2"><span className="sr-only">Open</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((entry) => (
              <tr key={entry.id} className={cn("border-t border-hairline hover:bg-surface", !entry.enabled && entry.status === "custom" && "text-muted")}>
                <td className="px-3 py-2.5">
                  <Link href={`/agents/${encodeURIComponent(entry.id)}`} className="font-semibold text-ink hover:text-primary hover:underline">{entry.name}</Link>
                  <div className="font-mono text-[11px] text-muted">{entry.id}</div>
                </td>
                <td className="px-3 py-2.5"><StatusChip capability={capabilityOf(entry)} label={entry.status === "custom" && !entry.enabled ? "Off" : undefined} /></td>
                <td className="px-3 py-2.5">{entry.authority ? <AuthorityBadge authority={entry.authority} /> : <span className="text-muted">Not configured</span>}</td>
                <td className="px-3 py-2.5 text-[12px] text-muted">{entry.inputs.length} {entry.inputs.length === 1 ? "input" : "inputs"}</td>
                <td className="px-3 py-2.5 font-mono text-[12px] text-muted">{lastRunText(entry)}</td>
                <td className="px-3 py-2.5 text-right">
                  <Link href={`/agents/${encodeURIComponent(entry.id)}`} className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-[12px] font-semibold text-primary hover:bg-surface">
                    Details <Icon name="chevron_right" className="text-[16px]" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-2 md:hidden">
        {rows.map((entry) => (
          <li key={entry.id}>
            <Link href={`/agents/${encodeURIComponent(entry.id)}`} className="flex flex-col gap-2 rounded-[14px] border border-hairline bg-canvas p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-ink">{entry.name}</div>
                  <div className="font-mono text-[11px] text-muted">{entry.id}</div>
                </div>
                <StatusChip capability={capabilityOf(entry)} label={entry.status === "custom" && !entry.enabled ? "Off" : undefined} />
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted">
                {entry.authority ? <AuthorityBadge authority={entry.authority} /> : null}
                <span>{lastRunText(entry)}</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Segmented({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div role="group" aria-label={label} className="flex h-9 items-center rounded-lg border border-hairline bg-canvas p-0.5 text-[12px]">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "h-full rounded-md px-2.5 font-semibold",
            value === option.value ? "bg-primary-container text-on-primary" : "text-muted hover:text-ink",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
