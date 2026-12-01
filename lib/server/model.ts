/** The scenario computed from current settings, merged with what people have done. */
import { createHash } from "crypto";
import { defaultAlertSettings, recoveryLabel, type AlertSettings } from "../engine/alerts";
import { getAgent } from "../engine/catalog";
import { clockAfter } from "../engine/context";
import { buildScenario } from "../engine/scenario";
import { resolveSettings, type EngineSettings } from "../engine/settings";
import { agentStates, type AgentStates } from "../engine/status";
import type { AircraftFlag, Decision, DepartmentId, Issue, Option, Priority, Scenario, Severity } from "../engine/types";
import { canSee, defaultMatrix, isAdmin, type Actor, type PermissionMatrix } from "./permissions";
import * as repo from "./repo";

export type DecisionStatus = "pending" | "escalated" | "accepted" | "rejected" | "needs_review";

export interface OptionView extends Option {
  /** Still blocked after any human release. */
  effectiveBlocked: boolean;
  release: repo.Stamp | null;
}

export interface DecisionView extends Omit<Decision, "options"> {
  options: OptionView[];
  status: DecisionStatus;
  /** Open for someone to decide. */
  pending: boolean;
  fingerprint: string;
  record: repo.DecisionRecord | null;
  escalation: repo.Stamp | null;
  /** Still open although the scenario clock is past the deadline. */
  deadlinePassed: boolean;
}

export interface IssueView extends Issue {
  resolved: boolean;
}

export interface AircraftView extends AircraftFlag {
  cleared: repo.Stamp | null;
}

export interface Model {
  settings: EngineSettings;
  overrides: ReturnType<typeof repo.allSettings>;
  states: AgentStates;
  alerts: AlertSettings;
  permissions: PermissionMatrix;
  startedAt: string;
  scenario: Scenario;
  decisions: DecisionView[];
  issues: IssueView[];
  aircraft: AircraftView[];
}

export function hash(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 16);
}

/** Changes whenever something a person approved against changes (rules G18, G19). */
export function fingerprint(d: Decision): string {
  return hash([
    d.autonomy,
    d.approver,
    d.recommendedOptionId,
    d.options.map((o) => [o.id, o.label, o.description, o.cost, o.fuelMarginMin, o.blocked, o.blockReason, o.checks.map((c) => [c.agentId, c.verdict, c.note])]),
  ]);
}

/** A release only holds while the block it answered stays the same. */
export function blockSignature(o: Option): string {
  return hash([o.blockedBy, o.blockReason]);
}

export function loadModel(now = Date.now()): Model {
  const overrides = repo.allSettings();
  const values = Object.fromEntries(Object.entries(overrides).map(([key, entry]) => [key, entry.value]));
  const settings = resolveSettings(values);
  const scenario = buildScenario(settings);
  const records = repo.decisionRecords();
  const escalated = repo.escalations();
  const released = repo.releases();
  const cleared = repo.clearances();
  const startedAt = String(values["scenario.startedAt"] ?? new Date(now).toISOString());

  const decisions: DecisionView[] = scenario.decisions.map((d) => {
    const record = records.get(d.id) ?? null;
    const escalation = escalated.get(d.id) ?? null;
    const print = fingerprint(d);
    let status: DecisionStatus = escalation ? "escalated" : "pending";
    if (record) status = record.status === "accepted" && record.fingerprint !== print ? "needs_review" : record.status;
    const options: OptionView[] = d.options.map((o) => {
      const stamp = released.get(`${d.id}:${o.id}`);
      const release = o.blocked && stamp && stamp.signature === blockSignature(o) ? stamp : null;
      return { ...o, release, effectiveBlocked: o.blocked && !release };
    });
    const pending = status !== "accepted" && status !== "rejected";
    const deadlinePassed = pending && d.deadlineMinutes !== null && now - Date.parse(startedAt) >= d.deadlineMinutes * 60_000;
    return {
      ...d,
      deadline: deadlinePassed
        ? `The ${clockAfter(d.deadlineMinutes!)} decision time has passed. Fuel margins shown are the 12:20 reading: check actual fuel with the dispatcher now.`
        : d.deadline,
      deadlinePassed,
      options,
      status,
      pending,
      fingerprint: print,
      record,
      escalation,
    };
  });

  const byId = new Map(decisions.map((d) => [d.id, d]));
  const issues: IssueView[] = scenario.issues.map((i) => {
    const linked = i.decisionId ? byId.get(i.decisionId) : undefined;
    return { ...i, resolved: linked ? !linked.pending : false };
  });

  const aircraft: AircraftView[] = scenario.aircraft.map((a) => {
    const stamp = cleared.get(a.aircraftId);
    const valid = a.blocked && stamp && stamp.signature === hash(a.blockReason) ? stamp : null;
    return { ...a, cleared: valid, blocked: a.blocked && !valid };
  });

  return {
    settings,
    overrides,
    states: agentStates(settings),
    alerts: (values["alerts"] as AlertSettings | undefined) ?? defaultAlertSettings(),
    permissions: (values["permissions"] as PermissionMatrix | undefined) ?? defaultMatrix(),
    startedAt,
    scenario,
    decisions,
    issues,
    aircraft,
  };
}

export interface Notification {
  id: string;
  severity: Severity;
  priority: Priority;
  /** Department that must respond. */
  departmentId: DepartmentId;
  title: string;
  message: string;
  suggestion: string;
  link: string;
  read: boolean;
  raisedAt: string;
  /** Nobody responsible acknowledged it within the response time. */
  overdue: boolean;
}

type Draft = Omit<Notification, "read" | "overdue" | "raisedAt"> & { visible: boolean };

/** For agent status alerts, the clock starts when the setting changed. */
function raisedAt(model: Model, id: string): string {
  const match = id.match(/^issue:iss-agent-(.+)$/);
  if (!match) return model.startedAt;
  const times = Object.entries(model.overrides)
    .filter(([key]) => key === `agent:${match[1]}` || key.startsWith(`app:${match[1]}.`))
    .map(([, entry]) => entry.updatedAt);
  return [model.startedAt, ...times].sort().at(-1)!;
}

function drafts(model: Model, actor: Actor): Draft[] {
  const out: Draft[] = [];
  for (const issue of model.issues) {
    if (issue.resolved) continue;
    out.push({
      id: `issue:${issue.id}`,
      severity: issue.severity,
      priority: issue.priority,
      departmentId: getAgent(issue.agentId).departmentId,
      title: issue.title,
      message: issue.detail,
      suggestion: issue.suggestion,
      link: issue.decisionId && model.decisions.some((d) => d.id === issue.decisionId && canSee(actor, d.visibleTo))
        ? `/suggestions/${issue.decisionId}`
        : "/alerts",
      visible: canSee(actor, issue.visibleTo),
    });
  }
  for (const d of model.decisions) {
    if (!d.pending) continue;
    const owner: DepartmentId = d.escalation ? "coo" : d.approver;
    const human = d.autonomy === "human_decides";
    out.push({
      // A new id after a change, so a stale acknowledgment does not hide the review.
      id: d.status === "needs_review" ? `review:${d.id}:${d.fingerprint}` : `decision:${d.id}:${d.status}`,
      severity: human ? "critical" : "high",
      priority: human ? "P1" : "P2",
      departmentId: owner,
      title: `${d.status === "needs_review" ? "Needs re-review" : d.escalation ? "Escalated" : "Waiting for a decision"}: ${d.title}`,
      message: d.summary,
      suggestion: d.recommendedOptionId
        ? `Recommended: ${d.options.find((o) => o.id === d.recommendedOptionId)?.label ?? ""}`
        : "No recommendation: a person chooses.",
      link: `/suggestions/${d.id}`,
      visible: isAdmin(actor) || actor.departmentId === owner,
    });
  }
  for (const a of model.aircraft) {
    if (!a.blocked) continue;
    out.push({
      id: `aircraft:${a.aircraftId}:${hash(a.blockReason)}`,
      severity: "critical",
      priority: "P1",
      departmentId: "maintenance",
      title: `Next departure blocked: ${a.aircraftId}`,
      message: `${a.type}, ${recoveryLabel(a.recoveryPriority).toLowerCase()}. ${a.blockReason ?? ""}`,
      suggestion: "Inspect, then clear the block once airworthiness is confirmed.",
      link: "/dashboard#aircraft",
      visible: isAdmin(actor) || actor.departmentId === "maintenance",
    });
  }
  return out;
}

export function notificationsFor(model: Model, actor: Actor, now = Date.now()): Notification[] {
  const reads = repo.allReads();
  const users = new Map(repo.listUsers().map((u) => [u.id, u]));
  const order = { P0: 0, P1: 1, P2: 2, P3: 3 };

  return drafts(model, actor)
    .filter((d) => d.visible)
    .map(({ visible: _visible, ...d }) => {
      const readers = reads.filter((r) => r.notificationId === d.id).map((r) => r.userId);
      const acknowledged = readers.some((id) => {
        const u = users.get(id);
        return u && u.level !== "viewer" && (u.level === "admin" || u.departmentId === d.departmentId);
      });
      const raised = raisedAt(model, d.id);
      const limit = model.alerts.ackSeconds[d.priority];
      return {
        ...d,
        link: isAdmin(actor) && d.link === "/dashboard#aircraft" ? "/admin/flights#aircraft" : d.link,
        raisedAt: raised,
        read: readers.includes(actor.id),
        overdue: limit > 0 && !acknowledged && now - Date.parse(raised) > limit * 1000,
      };
    })
    .sort((a, b) => Number(a.read) - Number(b.read) || order[a.priority] - order[b.priority]);
}
