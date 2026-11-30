import { buildScenario } from "../engine/scenario";
import type { Decision, Issue, Option, Role, Scenario, Severity } from "../engine/types";
import { readState, type DecisionStatus, type ReleaseRecord, type State, type User } from "./store";

export interface OptionView extends Option {
  /** Still blocked after any human release. */
  effectiveBlocked: boolean;
  release: ReleaseRecord | null;
}

export interface DecisionView extends Omit<Decision, "options"> {
  options: OptionView[];
  status: DecisionStatus;
  /** Decision is open for its approver (includes escalated). */
  pending: boolean;
  chosenOptionId: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  comment: string | null;
  escalation: { by: string; at: string; reason: string } | null;
}

export interface IssueView extends Issue {
  resolved: boolean;
}

export interface AircraftView {
  aircraftId: string;
  type: string;
  deadline: string;
  recoveryPriority: string;
  blocked: boolean;
  cleared: ReleaseRecord | null;
}

export interface Notification {
  id: string;
  severity: Severity;
  title: string;
  message: string;
  suggestion: string;
  link: string;
  read: boolean;
}

export interface Model {
  scenario: Scenario;
  state: State;
  decisions: DecisionView[];
  issues: IssueView[];
  aircraft: AircraftView[];
}

export function loadModel(): Model {
  const state = readState();
  const scenario = buildScenario();

  const decisions: DecisionView[] = scenario.decisions.map((d) => {
    const rec = state.decisions[d.id] ?? null;
    const esc = state.escalations[d.id] ?? null;
    const status: DecisionStatus = rec ? rec.status : esc ? "escalada" : "pendiente";
    const options: OptionView[] = d.options.map((o) => {
      const release = state.releases[`${d.id}:${o.id}`] ?? null;
      return { ...o, release, effectiveBlocked: o.blocked && !release };
    });
    return {
      ...d,
      options,
      status,
      pending: status === "pendiente" || status === "escalada",
      chosenOptionId: rec?.optionId ?? null,
      decidedBy: rec?.by ?? null,
      decidedAt: rec?.at ?? null,
      comment: rec?.comment ?? null,
      escalation: esc,
    };
  });

  const byId = new Map(decisions.map((d) => [d.id, d]));
  const issues: IssueView[] = scenario.issues.map((i) => {
    const dec = i.decisionId ? byId.get(i.decisionId) : undefined;
    return { ...i, resolved: dec ? !dec.pending : false };
  });

  const aircraft: AircraftView[] = scenario.aircraft.map((a) => {
    const cleared = state.aircraftCleared[a.aircraftId] ?? null;
    return { ...a, cleared, blocked: a.blocked && !cleared };
  });

  return { scenario, state, decisions, issues, aircraft };
}

export function canSee(role: Role, visibleTo: Role[]): boolean {
  return role === "admin" || visibleTo.includes(role);
}

/** Admin (gerente) can decide any open decision. Others only their own approver role. */
export function canDecide(user: User, decision: DecisionView): boolean {
  if (!decision.pending) return false;
  return user.role === "admin" || user.role === decision.approverRole;
}

export function canRelease(user: User): boolean {
  return user.role === "admin";
}

export function canEscalate(user: User, decision: DecisionView): boolean {
  return (
    user.role === "poo" &&
    decision.pending &&
    decision.approverRole === "poo" &&
    decision.autonomy !== "human_decides" &&
    !decision.escalation
  );
}

export function notificationsFor(model: Model, user: User): Notification[] {
  const read = new Set(model.state.readNotifications[user.id] ?? []);
  const out: Notification[] = [];

  for (const issue of model.issues) {
    if (user.role !== "admin" && !issue.notifyRoles.includes(user.role)) continue;
    const id = `issue:${issue.id}`;
    out.push({
      id,
      severity: issue.severity,
      title: issue.title,
      message: issue.detail,
      suggestion: issue.suggestion,
      link: issue.decisionId ? `#${issue.decisionId}` : "#problemas",
      read: read.has(id),
    });
  }

  for (const d of model.decisions) {
    if (!d.pending) continue;
    if (d.approverRole !== user.role && user.role !== "admin") continue;
    const id = `decision:${d.id}`;
    out.push({
      id,
      severity: d.autonomy === "human_decides" ? "critica" : "alta",
      title: `Decisión pendiente: ${d.title}`,
      message: d.summary,
      suggestion: d.recommendedOptionId
        ? `Recomendación: ${d.options.find((o) => o.id === d.recommendedOptionId)?.label ?? ""}`
        : "Sin recomendación: decisión humana.",
      link: `#${d.id}`,
      read: read.has(id),
    });
  }

  if (user.role === "maintenance" || user.role === "admin") {
    for (const a of model.aircraft) {
      if (!a.blocked) continue;
      const id = `aircraft:${a.aircraftId}`;
      out.push({
        id,
        severity: "critica",
        title: `Bloqueo de despacho: ${a.aircraftId}`,
        message: `${a.type}, vencimiento de mantenimiento ${a.deadline}, prioridad ${a.recoveryPriority}.`,
        suggestion: "Inspección y liberación del bloqueo tras confirmar la aeronavegabilidad.",
        link: "#aviones",
        read: read.has(id),
      });
    }
  }

  return out;
}
