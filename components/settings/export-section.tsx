"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/shell/icon";
import { Button } from "@/components/ui/button";
import { exportFileName, isConsoleExport, type ConsoleExport } from "@/lib/export-shape";
import { OPTION_TITLE } from "@/lib/execution-state";

type Preview = { kind: "loading" } | { kind: "ready"; data: ConsoleExport } | { kind: "failed"; message: string };

function readError(body: unknown): string {
  if (typeof body === "object" && body !== null && "error" in body && typeof body.error === "string") return body.error;
  return "The export did not match the expected shape.";
}

async function fetchExport(): Promise<ConsoleExport> {
  const response = await fetch("/api/export", { cache: "no-store" });
  const body: unknown = await response.json();
  if (!response.ok || !isConsoleExport(body)) throw new Error(readError(body));
  return body;
}

export function ExportSection() {
  const [preview, setPreview] = useState<Preview>({ kind: "loading" });
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const data = await fetchExport();
      setPreview({ kind: "ready", data });
      return data;
    } catch (error) {
      setPreview({ kind: "failed", message: error instanceof Error ? error.message : "The export could not be built." });
      return null;
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function download() {
    setBusy(true);
    const data = await refresh();
    setBusy(false);
    if (!data) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = exportFileName(data.exportedAt);
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <section id="export" className="scroll-mt-16 rounded-2xl bg-canvas p-4 shadow-sm" aria-labelledby="export-title">
      <h2 id="export-title" className="text-[15px] font-semibold text-ink">Export</h2>
      <p className="mt-1 text-[12px] text-muted">
        Download the agents&apos; shared state as JSON.{" "}
        <Link href="/help#export" className="font-semibold text-primary hover:underline">What the snapshot includes</Link>
      </p>
      <div className="mt-3 rounded-xl border border-hairline bg-surface px-3 py-3 text-[13px]" aria-live="polite">
        {preview.kind === "loading" ? <p className="text-muted">Reading the current state.</p> : null}
        {preview.kind === "failed" ? <p className="text-critical-ink" role="alert">{preview.message}</p> : null}
        {preview.kind === "ready" ? <ExportPreview data={preview.data} /> : null}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button type="button" onClick={() => void download()} disabled={busy}>
          <Icon name="download" className="text-[16px]" />
          {busy ? "Preparing" : "Download JSON"}
        </Button>
        <Button type="button" variant="outline" onClick={() => void refresh()} disabled={busy}>
          Refresh preview
        </Button>
      </div>
    </section>
  );
}

function ExportPreview({ data }: { data: ConsoleExport }) {
  const visible = data.orchestrator.options.filter((option) => option.visible).length;
  const decision = data.execution.decision ? OPTION_TITLE[data.execution.decision.optionId] : "none recorded";
  const rows: [string, string][] = [
    ["Agents", String(data.agents.length)],
    ["Options", `${data.orchestrator.options.length} (${visible} visible, ${data.orchestrator.rankedOptionId ?? "none"} ranked)`],
    ["Open conflicts", String(data.conflicts.length)],
    ["Saved profiles", String(data.savedProfiles.length)],
    ["Agent run", data.execution.paused ? "paused" : "running"],
    ["Recorded choice", decision],
  ];
  return (
    <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
      {rows.map(([label, value], index) => (
        <div key={`${index}-${label}`} className="flex justify-between gap-3">
          <dt className="text-muted">{label}</dt>
          <dd className="text-right font-mono text-ink">{value}</dd>
        </div>
      ))}
      <div className="flex justify-between gap-3 sm:col-span-2">
        <dt className="text-muted">Versions</dt>
        <dd className="text-right font-mono text-[12px] text-ink">rules {data.versions.rules} · system {data.versions.system} · seed {data.versions.seed}</dd>
      </div>
    </dl>
  );
}
