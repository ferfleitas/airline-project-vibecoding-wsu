"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { StationRail } from "@/components/desk/station-rail";
import { DeskLoading, EmptySnapshot, SourcesFailed } from "@/components/desk/desk-states";
import { ConsoleShell, useAgentsPaused } from "@/components/shell/console-shell";
import { Icon } from "@/components/shell/icon";
import { AuthorityBadge, RegulatoryBadge } from "@/components/ui/autonomy-badge";
import { Button } from "@/components/ui/button";
import { DenToggle } from "@/components/ui/den-toggle";
import { leadSeat, situationPositions, unrankedSentence, type SituationPosition } from "@/lib/agent-positions";
import { applyOverlay, type ProfileOverlay } from "@/lib/agent-profile";
import type { AgentReport, Authority } from "@/lib/contract";
import { defaultExecution, parseExecution, type ExecutionState } from "@/lib/execution-state";
import { openConflicts, type OpenConflict } from "@/lib/open-conflicts";
import { orchestrate, type DeskOption, type OptionId, type Orchestration } from "@/lib/orchestrate";
import { runAgents } from "@/lib/run-agents";
import type { DeskSeed, KeynoteBeat } from "@/lib/seed-types";
import { cn } from "@/lib/utils";

type LoadState =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "empty" }
  | { kind: "ready"; seed: DeskSeed };

type RecordedDecision = {
  option: DeskOption;
  rationale: string;
  recordedAt: string;
};

function persistExecution(patch: Partial<ExecutionState>) {
  void fetch("/api/runtime", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(patch),
  }).catch(() => undefined);
}

function readRuntimeClient(value: unknown): ExecutionState {
  try {
    return parseExecution(value);
  } catch {
    return defaultExecution();
  }
}

function readSnapshot(value: unknown): { status: string; seed?: DeskSeed } | null {
  if (typeof value !== "object" || value === null) return null;
  const record = Object.fromEntries(Object.entries(value));
  if (typeof record.status !== "string") return null;
  if (!isDeskSeed(record.seed)) return { status: record.status };
  return { status: record.status, seed: record.seed };
}

function isDeskSeed(value: unknown): value is DeskSeed {
  return typeof value === "object" && value !== null && "keynote" in value && "a31" in value && "station" in value && "manifest" in value;
}

function readOverlays(value: unknown): ProfileOverlay[] {
  if (typeof value !== "object" || value === null) return [];
  const record = Object.fromEntries(Object.entries(value));
  if (!Array.isArray(record.agents)) return [];
  const overlays: ProfileOverlay[] = [];
  for (const item of record.agents) {
    if (typeof item !== "object" || item === null) continue;
    const agent = Object.fromEntries(Object.entries(item));
    if (typeof agent.id !== "string" || typeof agent.name !== "string" || typeof agent.role !== "string") continue;
    if (!Array.isArray(agent.rules) || !agent.rules.every((rule) => typeof rule === "string")) continue;
    overlays.push({ id: agent.id, name: agent.name, role: agent.role, rules: agent.rules });
  }
  return overlays;
}

export function DecisionRoom() {
  const [load, setLoad] = useState<LoadState>({ kind: "loading" });
  const [beatId, setBeatId] = useState("wed-1220");
  const [denLegal, setDenLegal] = useState(false);
  const [selected, setSelected] = useState<OptionId | null>(null);
  const [rationale, setRationale] = useState("");
  const [record, setRecord] = useState<RecordedDecision | null>(null);
  const [rationaleError, setRationaleError] = useState("");
  const [overlays, setOverlays] = useState<ProfileOverlay[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    Promise.all([
      fetch("/api/snapshot", { signal, cache: "no-store" }).then((response) => response.json()),
      fetch("/api/runtime", { signal, cache: "no-store" }).then((response) => response.json()),
      fetch("/api/agents", { signal, cache: "no-store" }).then((response) => response.json()),
    ])
      .then((results) => {
        const snapshot = readSnapshot(results[0]);
        if (!snapshot || snapshot.status === "empty" || !snapshot.seed) {
          setLoad(snapshot && snapshot.status === "empty" ? { kind: "empty" } : { kind: "failed" });
          return;
        }
        if (snapshot.status !== "ok") {
          setLoad({ kind: "failed" });
          return;
        }
        const execution = readRuntimeClient(results[1]);
        const nextOverlays = readOverlays(results[2]);
        const reports = runAgents(snapshot.seed).map((report) => applyOverlay(report, nextOverlays.find((item) => item.id === report.identity.id)));
        const restored = execution.decision
          ? orchestrate(snapshot.seed, reports, execution.denVisible).options.find((option) => option.id === execution.decision?.optionId)
          : undefined;
        setOverlays(nextOverlays);
        setDenLegal(execution.denVisible);
        setSelected(execution.selectedOption);
        setRationale(execution.rationale);
        setRecord(restored && execution.decision
          ? { option: restored, rationale: execution.decision.rationale, recordedAt: execution.decision.recordedAt }
          : null);
        setLoad({ kind: "ready", seed: snapshot.seed });
        setBeatId(snapshot.seed.keynote.decisionBeatId);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoad({ kind: "failed" });
      });
    return () => controller.abort();
  }, []);

  if (load.kind === "loading") return <DeskLoading />;
  if (load.kind === "failed") return <SourcesFailed />;
  if (load.kind === "empty") return <EmptySnapshot />;

  return (
    <ReadyDesk
      seed={load.seed}
      beatId={beatId}
      setBeatId={setBeatId}
      denLegal={denLegal}
      setDenLegal={(next) => {
        setDenLegal(next);
        if (!next && selected === "return-den") {
          setSelected(null);
          persistExecution({ denVisible: next, selectedOption: null });
          return;
        }
        persistExecution({ denVisible: next });
      }}
      selected={selected}
      setSelected={(id) => {
        setSelected(id);
        persistExecution({ selectedOption: id });
      }}
      rationale={rationale}
      setRationale={(value) => {
        setRationale(value);
        persistExecution({ rationale: value });
      }}
      record={record}
      setRecord={(value) => {
        setRecord(value);
        persistExecution({
          decision: value
            ? { optionId: value.option.id, rationale: value.rationale, recordedAt: value.recordedAt }
            : null,
        });
      }}
      rationaleError={rationaleError}
      setRationaleError={setRationaleError}
      overlays={overlays}
    />
  );
}

function ReadyDesk({
  seed,
  beatId,
  setBeatId,
  denLegal,
  setDenLegal,
  selected,
  setSelected,
  rationale,
  setRationale,
  record,
  setRecord,
  rationaleError,
  setRationaleError,
  overlays,
}: {
  seed: DeskSeed;
  beatId: string;
  setBeatId: (id: string) => void;
  denLegal: boolean;
  setDenLegal: (value: boolean) => void;
  selected: OptionId | null;
  setSelected: (id: OptionId) => void;
  rationale: string;
  setRationale: (value: string) => void;
  record: RecordedDecision | null;
  setRecord: (value: RecordedDecision | null) => void;
  rationaleError: string;
  setRationaleError: (value: string) => void;
  overlays: ProfileOverlay[];
}) {
  const reports = useMemo(
    () => runAgents(seed).map((report) => applyOverlay(report, overlays.find((item) => item.id === report.identity.id))),
    [seed, overlays],
  );
  const orchestration = useMemo(() => orchestrate(seed, reports, denLegal), [seed, reports, denLegal]);
  const beat = seed.keynote.beats.find((item) => item.id === beatId) ?? seed.keynote.beats[0];
  const decisionOpen = beat.phase === "decision";
  const visibleOptions = orchestration.options.filter((option) => option.visible);
  const conflicts = useMemo(() => openConflicts(seed), [seed]);
  const params = useSearchParams();
  const linkedConflict = params.get("conflict");
  const linkedOption = params.get("option");
  const [conflictId, setConflictId] = useState(conflicts[0]?.id ?? "");
  const [agentId, setAgentId] = useState(() => leadSeat(conflicts[0]?.id ?? ""));
  const [detailOpen, setDetailOpen] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [focusTarget, setFocusTarget] = useState<string | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const activeConflict = conflicts.find((item) => item.id === conflictId) ?? conflicts[0] ?? null;
  const positions = useMemo(
    () => (activeConflict ? situationPositions(activeConflict.id, reports, orchestration.options) : []),
    [activeConflict, reports, orchestration.options],
  );
  const activePosition = positions.find((item) => item.id === agentId) ?? positions[0] ?? null;
  const selectedOption = visibleOptions.find((option) => option.id === selected) ?? null;

  useEffect(() => {
    const conflict = conflicts.find((item) => item.id === linkedConflict)
      ?? (linkedOption ? conflicts.find((item) => item.kind === "source") : undefined);
    if (!conflict) return;
    setConflictId(conflict.id);
    setAgentId(leadSeat(conflict.id));
    setDetailOpen(true);
    setFocusTarget(conflict.kind === "source" && decisionOpen ? "decision-actions" : "conflict-sources");
    setFocusTick((value) => value + 1);
  }, [linkedConflict, linkedOption]);

  useEffect(() => {
    if (!focusTarget) return;
    const node = document.getElementById(focusTarget);
    node?.scrollIntoView({ block: "nearest" });
    node?.focus();
  }, [focusTarget, focusTick]);

  function recordDecision() {
    const option = visibleOptions.find((item) => item.id === selected);
    if (!option) {
      setRationaleError("Select a hold or a divert before recording.");
      return;
    }
    if (rationale.trim().length === 0) {
      setRationaleError("A rationale is required before this diversion is recorded.");
      return;
    }
    setRationaleError("");
    setRecord({
      option,
      rationale: rationale.trim(),
      recordedAt: new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }),
    });
  }

  function selectConflict(id: string) {
    setConflictId(id);
    setAgentId(leadSeat(id));
    setDetailOpen(false);
    setInspecting(true);
  }

  function openConflict(conflict: OpenConflict) {
    setConflictId(conflict.id);
    setAgentId(leadSeat(conflict.id));
    setDetailOpen(true);
    const target = conflict.kind === "source" && decisionOpen ? "decision-actions" : "conflict-sources";
    setFocusTarget(target);
    setFocusTick((value) => value + 1);
  }

  function reviewSources() {
    setDetailOpen(true);
    setFocusTarget("conflict-sources");
    setFocusTick((value) => value + 1);
  }

  return (
    <ConsoleShell
      active="approvals"
      approvals={conflicts.length}
      inspector={
        <DecisionInspector
          conflict={activeConflict}
          option={activeConflict?.kind === "source" ? selectedOption : null}
          record={record}
          position={activePosition}
        />
      }
      inspectorOpen={inspecting}
      onInspectorOpenChange={setInspecting}
    >
      <div className="mx-auto flex w-full max-w-[1720px] flex-col gap-4 p-4 lg:p-6">
        <header>
          <h1 className="text-[26px] font-semibold tracking-tight text-ink sm:text-[32px]">Approvals</h1>
          <p className="mt-1 max-w-3xl text-[13px] text-muted">Pick a row. Read that situation&apos;s agent positions, then use the action for that row.</p>
        </header>

        <div className="grid items-start gap-3 min-[540px]:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
          <div className="min-w-0 max-h-[220px] overflow-y-auto rounded-2xl min-[540px]:max-h-[calc(100vh-8.5rem)]">
            <ConflictQueue conflicts={conflicts} activeId={activeConflict?.id ?? ""} onSelect={selectConflict} onOpen={openConflict} />
          </div>
          {activeConflict ? (
            <SituationPanel
              conflict={activeConflict}
              positions={positions}
              agentId={activePosition?.id ?? ""}
              onAgent={setAgentId}
              ranking={unrankedSentence(orchestration.options, orchestration.rankedOptionId)}
              rulesVersion={orchestration.rulesVersion}
              decisionOpen={decisionOpen}
              beat={beat}
              onOpenDecision={() => setBeatId(seed.keynote.decisionBeatId)}
              denLegal={denLegal}
              setDenLegal={setDenLegal}
              visibleOptions={visibleOptions}
              selected={selected}
              setSelected={setSelected}
              rationale={rationale}
              setRationale={setRationale}
              record={record}
              setRecord={setRecord}
              rationaleError={rationaleError}
              recordDecision={recordDecision}
              detailOpen={detailOpen}
              onReviewSources={reviewSources}
              activePosition={activePosition}
            />
          ) : null}
        </div>

        <Reachable title="Scenario clock">
          <ScenarioClock beats={seed.keynote.beats} activeId={beat.id} onSelect={setBeatId} />
        </Reachable>
        <Reachable title="What we know and what we don't">
          <ConflictList orchestration={orchestration} />
        </Reachable>
        <Reachable title="Full agent reports">
          <AgentGrid reports={reports} />
        </Reachable>
        <Reachable title="Station context">
          <StationRail seed={seed} denReturnLegal={denLegal} />
        </Reachable>
      </div>
    </ConsoleShell>
  );
}

function Reachable({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="rounded-2xl border border-hairline bg-canvas">
      <summary className="cursor-pointer px-4 py-3 text-[15px] font-semibold text-ink">{title}</summary>
      <div className="border-t border-hairline px-4 py-4">{children}</div>
    </details>
  );
}

function ScenarioClock({ beats, activeId, onSelect }: { beats: KeynoteBeat[]; activeId: string; onSelect: (id: string) => void }) {
  return (
    <div aria-label="Scenario clock">
      <p className="font-mono text-[11px] uppercase tracking-wider text-muted">Scenario clock</p>
      <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
        {beats.map((beat) => (
          <button
            key={beat.id}
            type="button"
            aria-pressed={beat.id === activeId}
            onClick={() => onSelect(beat.id)}
            className={`min-h-11 min-w-[9.5rem] shrink-0 rounded-[16px] border px-3 py-2 text-left ${beat.id === activeId ? "border-command bg-command text-on-command" : "border-hairline bg-canvas text-ink"}`}
          >
            <span className="block font-mono text-[11px] uppercase">{beat.when}</span>
            <span className="block text-[13px] font-semibold">{beat.status}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ContextBeat({ beat, onOpen }: { beat: KeynoteBeat; onOpen: () => void }) {
  return (
    <section className="rounded-[20px] border border-hairline bg-canvas p-4">
      <h2 className="text-[19px] font-semibold text-ink">{beat.when} · {beat.status}</h2>
      <p className="mt-2 text-[13px]">{beat.detail}</p>
      <p className="mt-2 text-[12px] text-muted">Status only. Open conflicts are on the 12:20 list.</p>
      <Button type="button" className="mt-3" variant="outline" onClick={onOpen}>Open the 12:20 decision</Button>
    </section>
  );
}

function DirectiveBeat({ beat, onOpen }: { beat: KeynoteBeat; onOpen: () => void }) {
  return (
    <section className="rounded-[20px] border border-hairline bg-canvas p-4">
      <h2 className="text-[19px] font-semibold text-ink">{beat.when} · COO directive</h2>
      <p className="mt-2 text-[13px]">{beat.detail}</p>
      <p className="mt-2 text-[12px] text-muted">This is not a second computed scenario. The know / don&apos;t know panel sits on the 12:20 decision.</p>
      <Button type="button" className="mt-3" variant="outline" onClick={onOpen}>Return to the 12:20 decision</Button>
    </section>
  );
}

function LockedBeat({ beat }: { beat: KeynoteBeat }) {
  return (
    <section className="rounded-[20px] bg-command p-4 text-on-command">
      <h2 className="text-[19px] font-semibold">Locked · {beat.when}</h2>
      <p className="mt-2">{beat.detail}</p>
      <p className="mt-2 text-sm">Hub-down recovery is the next scenario, not this prototype.</p>
    </section>
  );
}

function rowAction(conflict: OpenConflict): string {
  return conflict.kind === "source" ? "Open approval" : "Review sources";
}

function ConflictQueue({
  conflicts,
  activeId,
  onSelect,
  onOpen,
}: {
  conflicts: OpenConflict[];
  activeId: string;
  onSelect: (id: string) => void;
  onOpen: (conflict: OpenConflict) => void;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-hairline bg-canvas" aria-labelledby="conflict-queue-title">
      <div className="border-b border-hairline px-4 py-3">
        <h2 id="conflict-queue-title" className="text-[15px] font-semibold text-ink">Open conflicts</h2>
        <p className="text-[12px] text-muted">Station items first, then source disagreements. {conflicts.length} open.</p>
      </div>
      <ul className="divide-y divide-hairline">
        {conflicts.map((conflict) => {
          const active = conflict.id === activeId;
          const action = rowAction(conflict);
          return (
            <li key={conflict.id} className={cn("flex flex-col gap-2 px-3 py-2", active && "bg-primary-tint/70")}>
              <button type="button" aria-pressed={active} aria-haspopup="dialog" onClick={() => onSelect(conflict.id)} className="min-w-0 text-left">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-ink">{conflict.title}</span>
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", conflict.kind === "source" ? "bg-caution-tint text-caution-ink" : "bg-surface-raised text-muted")}>{conflict.scope}</span>
                </span>
                <span className="mt-0.5 line-clamp-2 text-[12px] text-muted">{conflict.summary}</span>
              </button>
              <Button type="button" variant="outline" className="w-full" aria-label={`${action} for ${conflict.title}`} onClick={() => onOpen(conflict)}>
                {action}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function SituationPanel({
  conflict,
  positions,
  agentId,
  onAgent,
  ranking,
  rulesVersion,
  decisionOpen,
  beat,
  onOpenDecision,
  denLegal,
  setDenLegal,
  visibleOptions,
  selected,
  setSelected,
  rationale,
  setRationale,
  record,
  setRecord,
  rationaleError,
  recordDecision,
  detailOpen,
  onReviewSources,
  activePosition,
}: {
  conflict: OpenConflict;
  positions: SituationPosition[];
  agentId: string;
  onAgent: (id: string) => void;
  ranking: string;
  rulesVersion: string;
  decisionOpen: boolean;
  beat: KeynoteBeat;
  onOpenDecision: () => void;
  denLegal: boolean;
  setDenLegal: (value: boolean) => void;
  visibleOptions: DeskOption[];
  selected: OptionId | null;
  setSelected: (id: OptionId) => void;
  rationale: string;
  setRationale: (value: string) => void;
  record: RecordedDecision | null;
  setRecord: (value: RecordedDecision | null) => void;
  rationaleError: string;
  recordDecision: () => void;
  detailOpen: boolean;
  onReviewSources: () => void;
  activePosition: SituationPosition | null;
}) {
  const flightApproval = conflict.kind === "source" && decisionOpen;
  return (
    <section id="situation-panel" className="flex min-w-0 flex-col gap-3 rounded-2xl border border-hairline bg-canvas p-4 min-[540px]:sticky min-[540px]:top-14 min-[540px]:max-h-[calc(100vh-8.5rem)] min-[540px]:overflow-y-auto" aria-labelledby="situation-title">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="situation-title" className="text-[19px] font-semibold text-ink">{conflict.title}</h2>
          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", conflict.kind === "source" ? "bg-caution-tint text-caution-ink" : "bg-surface-raised text-muted")}>{conflict.scope}</span>
        </div>
        <p className="mt-1 text-[13px] text-muted">{conflict.summary}</p>
      </div>

      {!decisionOpen && beat.phase === "locked" ? <LockedBeat beat={beat} /> : null}
      {!decisionOpen && beat.phase === "context" ? <ContextBeat beat={beat} onOpen={onOpenDecision} /> : null}
      {!decisionOpen && beat.phase === "directive" ? <DirectiveBeat beat={beat} onOpen={onOpenDecision} /> : null}

      <p className="text-[13px] font-semibold text-ink">{ranking}</p>

      <div id="decision-actions" tabIndex={-1} className="rounded-[16px] border border-hairline bg-surface p-3 outline-none">
        {conflict.kind === "station" ? (
          <div className="flex flex-col gap-2">
            <p className="text-[13px] text-ink">This station conflict does not choose a flight.</p>
            <div>
              <Button type="button" onClick={onReviewSources}>Review sources</Button>
            </div>
          </div>
        ) : null}
        {conflict.kind === "source" && !decisionOpen ? (
          <p className="text-[13px] text-ink">The flight approval opens on the 12:20 decision.</p>
        ) : null}
        {flightApproval ? (
          <ChoiceButtons
            denLegal={denLegal}
            setDenLegal={setDenLegal}
            visibleOptions={visibleOptions}
            selected={selected}
            setSelected={setSelected}
          />
        ) : null}
      </div>

      <AgentSelector positions={positions} agentId={agentId} onAgent={onAgent} rulesVersion={rulesVersion} />

      {flightApproval ? (
        <RecordForm
          denLegal={denLegal}
          rationale={rationale}
          setRationale={setRationale}
          record={record}
          setRecord={setRecord}
          rationaleError={rationaleError}
          recordDecision={recordDecision}
          selected={selected}
        />
      ) : null}

      {activePosition ? <PositionDetail position={activePosition} /> : null}

      <div id="conflict-sources" tabIndex={-1} className="outline-none">
        {detailOpen ? (
          <div className="rounded-[16px] border border-hairline p-3">
            <h3 className="font-mono text-[11px] uppercase tracking-wider text-muted">Sources</h3>
            <div className="mt-2">
              <ConflictSources conflict={conflict} />
            </div>
          </div>
        ) : conflict.kind === "source" ? (
          <Button type="button" variant="outline" onClick={onReviewSources}>Review sources</Button>
        ) : null}
      </div>
    </section>
  );
}

function AgentSelector({
  positions,
  agentId,
  onAgent,
  rulesVersion,
}: {
  positions: SituationPosition[];
  agentId: string;
  onAgent: (id: string) => void;
  rulesVersion: string;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-[13px] font-semibold text-ink">Agent positions</legend>
      <p className="mt-1 text-[12px] text-muted">Each line is that agent&apos;s position. It is not a ranked choice.</p>
      <div className="mt-2 flex flex-col gap-1.5" role="radiogroup" aria-label="Agent positions">
        {positions.map((position) => {
          const active = position.id === agentId;
          return (
            <label key={position.id} className={cn("flex cursor-pointer gap-2 rounded-[14px] border px-3 py-1.5", active ? "border-command bg-primary-tint/70" : "border-hairline bg-canvas")}>
              <input
                type="radio"
                name="agent-position"
                className="mt-1 accent-command"
                checked={active}
                onChange={() => onAgent(position.id)}
              />
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-ink">{position.name}</span>
                  <AuthorityBadge authority={position.authority} />
                </span>
                <span className="mt-0.5 line-clamp-2 text-[12px] text-muted">{position.line}</span>
              </span>
            </label>
          );
        })}
      </div>
      <p className="mt-2 font-mono text-[11px] text-muted">Rules {rulesVersion}. Cost is not attached.</p>
    </fieldset>
  );
}

function PositionDetail({ position }: { position: SituationPosition }) {
  return (
    <div className="rounded-[16px] border border-hairline p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[13px] font-semibold text-ink">Position · {position.name}</h3>
        <AuthorityBadge authority={position.authority} />
      </div>
      {position.aboutConflict && position.detail ? <p className="mt-2 text-[13px]">{position.detail}</p> : null}
      {!position.aboutConflict ? <p className="mt-2 text-[13px] text-muted">{position.line}</p> : null}
      {position.notes.length > 0 ? (
        <div className="mt-3 flex flex-col gap-2">
          <h4 className="font-mono text-[11px] uppercase tracking-wider text-muted">Regulatory state</h4>
          {position.notes.map((note) => (
            <div key={`${note.ruleId}-${note.optionTitle ?? "shared"}-${note.state}`} className="rounded-[14px] border border-hairline p-2">
              <div className="flex flex-wrap items-center gap-2">
                <RegulatoryBadge state={note.state} />
                <span className="font-mono text-[11px] text-muted">{note.ruleId}{note.optionTitle ? ` · ${note.optionTitle}` : ""}</span>
              </div>
              <p className="mt-1 text-[12px]">{note.note}</p>
            </div>
          ))}
        </div>
      ) : null}
      {!position.aboutConflict ? (
        <div className="mt-3">
          <h4 className="font-mono text-[11px] uppercase tracking-wider text-muted">Snapshot recommendation</h4>
          <p className="mt-1 text-[13px]">{position.recommendation}</p>
        </div>
      ) : null}
    </div>
  );
}

function ChoiceButtons({
  denLegal,
  setDenLegal,
  visibleOptions,
  selected,
  setSelected,
}: {
  denLegal: boolean;
  setDenLegal: (value: boolean) => void;
  visibleOptions: DeskOption[];
  selected: OptionId | null;
  setSelected: (id: OptionId) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-[13px] font-semibold text-ink">Flight approval</h3>
        <AuthorityBadge authority="human_decides" />
      </div>
      <DenToggle checked={denLegal} onCheckedChange={setDenLegal} />
      <div className="flex flex-col gap-2" role="group" aria-label="Flight approval">
        {visibleOptions.map((option) => {
          const pressed = selected === option.id;
          return (
            <Button
              key={option.id}
              type="button"
              variant={pressed ? "default" : "outline"}
              aria-pressed={pressed}
              onClick={() => setSelected(option.id)}
              className={cn("min-h-11 w-full", pressed && "bg-command text-on-command hover:bg-command")}
            >
              {option.title}
            </Button>
          );
        })}
      </div>
    </div>
  );
}

function RecordForm({
  denLegal,
  rationale,
  setRationale,
  record,
  setRecord,
  rationaleError,
  recordDecision,
  selected,
}: {
  denLegal: boolean;
  rationale: string;
  setRationale: (value: string) => void;
  record: RecordedDecision | null;
  setRecord: (value: RecordedDecision | null) => void;
  rationaleError: string;
  recordDecision: () => void;
  selected: OptionId | null;
}) {
  const { paused } = useAgentsPaused();
  return (
    <div className="flex flex-col gap-3 rounded-[16px] border border-hairline bg-surface p-3">
      {paused ? <p className="rounded-[14px] bg-caution-tint px-3 py-2 text-[13px] text-caution-ink">Agents are paused. Recording stays closed until you resume them.</p> : null}
      <label htmlFor="rationale" className="text-[13px] font-semibold text-ink">Rationale</label>
      <textarea
        id="rationale"
        value={rationale}
        onChange={(event) => setRationale(event.target.value)}
        required
        rows={2}
        className="w-full rounded-[16px] border border-hairline bg-canvas p-3 text-ink"
      />
      {rationaleError ? <p className="text-[13px] text-critical">{rationaleError}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="button" className="min-h-11" onClick={recordDecision} disabled={paused || rationale.trim().length === 0 || !selected}>
          <Icon name="check" className="text-[16px]" />
          Record decision
        </Button>
        {record ? (
          <Button type="button" variant="outline" className="min-h-11" onClick={() => setRecord(null)}>
            Revise decision
          </Button>
        ) : null}
      </div>
      <p className="text-[12px] text-muted">A recorded choice does not book, send, or rewrite the schedule.</p>
      {record && !denLegal && record.option.id === "return-den" ? (
        <p className="text-[13px] text-muted">DEN is locked again. The recorded decision still stands until you revise it.</p>
      ) : null}
      {record ? <ConsequenceStrip record={record} /> : null}
    </div>
  );
}

function ConflictSources({ conflict }: { conflict: OpenConflict }) {
  if (conflict.readings.length === 0) {
    return <p className="text-[13px]">{conflict.detail}</p>;
  }
  return (
    <ul className="space-y-2">
      {conflict.readings.map((reading) => (
        <li key={reading.source}>
          <span className="block font-mono text-[11px] uppercase tracking-wide text-critical">{reading.source}</span>
          <span className="block text-[13px]">{reading.value}</span>
        </li>
      ))}
      {conflict.note ? <li className="text-[13px] text-ink">{conflict.note}</li> : null}
    </ul>
  );
}

function DecisionInspector({
  conflict,
  option,
  record,
  position,
}: {
  conflict: OpenConflict | null;
  option: DeskOption | null;
  record: RecordedDecision | null;
  position: SituationPosition | null;
}) {
  return (
    <div className="flex flex-col gap-3 text-[13px]">
      <div className="flex flex-col gap-2 rounded-[16px] bg-command p-3 text-on-command">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold">{conflict?.title ?? "Conflict"}</span>
          <span className="rounded-full bg-caution-tint px-2 py-0.5 text-[10px] font-bold text-caution-ink">{conflict?.scope ?? "Open"}</span>
        </div>
        <p className="text-[12px] text-on-command/75">{conflict?.summary}</p>
      </div>
      {conflict ? <ConflictSources conflict={conflict} /> : null}
      {position ? (
        <p className="text-[12px] text-muted"><span className="font-semibold text-ink">{position.name}.</span> {position.line}</p>
      ) : null}
      {option ? (
        <div className="flex flex-col gap-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">{option.title}</div>
          <RegulatoryBadge state={option.regulation.state} />
          <ul className="space-y-2">
            {option.regulation.findings.map((finding) => (
              <li key={finding.ruleId} className="rounded-[14px] border border-hairline p-2">
                <div className="font-mono text-[11px] text-critical">{finding.ruleId} · {finding.area}</div>
                <p className="mt-1 text-[12px]">{finding.note}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : conflict?.kind === "source" ? (
        <p className="rounded-[14px] border border-hairline bg-surface p-3 text-[12px] text-muted">Flight approval is in the main panel. None is ranked.</p>
      ) : (
        <p className="rounded-[14px] border border-hairline bg-surface p-3 text-[12px] text-muted">Station conflict. It does not by itself choose a flight.</p>
      )}
      {record ? <p className="text-[12px] text-muted">Recorded {record.recordedAt}: {record.option.title}. The schedule was not rewritten.</p> : null}
    </div>
  );
}

function ConflictList({ orchestration }: { orchestration: Orchestration }) {
  return (
    <div>
      <p className="text-[13px] text-muted">Wednesday 12:30 directive, answered on the 12:20 snapshot. Figures that disagree stay side by side.</p>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <article className="rounded-[20px] border border-hairline bg-canvas p-4">
          <h3 className="font-mono text-[11px] uppercase tracking-wide text-success">What we know</h3>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-sm">
            {orchestration.known.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </article>
        <article className="rounded-[20px] border border-hairline bg-canvas p-4">
          <h3 className="font-mono text-[11px] uppercase tracking-wide text-critical">What we don&apos;t know</h3>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-sm">
            {orchestration.unknowns.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </article>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {orchestration.conflicts.map((conflict) => (
          <article key={conflict.id} className="rounded-[20px] border border-hairline bg-canvas p-4">
            <h3 className="font-semibold text-ink">{conflict.topic}</h3>
            <ul className="mt-2 space-y-2 text-[13px]">
              {conflict.readings.map((reading) => (
                <li key={reading.source}>
                  <span className="block font-mono text-[11px] uppercase tracking-wide text-critical">{reading.source}</span>
                  {reading.value}
                </li>
              ))}
            </ul>
            {conflict.note ? <p className="mt-2 text-sm text-ink-soft">{conflict.note}</p> : null}
          </article>
        ))}
      </div>
    </div>
  );
}

function AgentGrid({ reports }: { reports: AgentReport[] }) {
  return (
    <div>
      <p className="text-[13px] text-muted">
        Each seat&apos;s report on this snapshot.{" "}
        <Link href="/help#graph" className="font-semibold text-primary hover:underline">How the seats read the snapshot</Link>
      </p>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        {reports.map((report) => (
          <article key={report.identity.id} className="rounded-[20px] border border-hairline bg-canvas p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-bold">{report.identity.name}</h3>
                <p className="text-sm text-ink-soft">{report.identity.role}</p>
              </div>
              <AuthorityBadge authority={report.authority} />
            </div>
            <p className="mt-2 text-sm">{report.finding}</p>
            <h4 className="mt-3 font-mono text-[11px] uppercase tracking-wide text-ink-soft">Evidence</h4>
            <ul className="mt-1 space-y-2 text-sm">
              {report.evidence.map((item) => (
                <li key={item.ref}>
                  <span className="block font-mono text-[11px] uppercase tracking-wide text-stop">{item.source} · {item.ref}</span>
                  {item.statement}
                </li>
              ))}
            </ul>
            <h4 className="mt-3 font-mono text-[11px] uppercase tracking-wide text-ink-soft">{sectionLabel(report.authority)}</h4>
            <p className="mt-1 text-sm">{report.recommendation}</p>
            <p className="mt-2 text-xs text-ink-soft">Human counterpart: {report.humanCounterpart}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

function sectionLabel(authority: Authority): string {
  if (authority === "event_producer") return "Publishes";
  if (authority === "hard_block") return "Block status";
  return "Recommendation";
}

function ConsequenceStrip({ record }: { record: RecordedDecision }) {
  return (
    <div className="rounded-[16px] border border-hairline bg-canvas p-3" aria-live="polite">
      <h3 className="font-bold">Consequence · {record.option.title}</h3>
      <p className="mt-1 text-sm">Recorded {record.recordedAt}. Rationale: {record.rationale}</p>
      <p className="mt-2 text-sm font-semibold">No booking was sent. No message was sent. The schedule was not rewritten.</p>
      <h4 className="mt-3 font-mono text-[11px] uppercase tracking-wide">New problems this choice creates</h4>
      <ul className="mt-1 list-disc space-y-1 pl-4 text-sm">
        {record.option.creates.map((item) => <li key={item}>{item}</li>)}
      </ul>
      <h4 className="mt-3 font-mono text-[11px] uppercase tracking-wide">What it does not solve</h4>
      <ul className="mt-1 list-disc space-y-1 pl-4 text-sm">
        {record.option.doesNotSolve.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </div>
  );
}
