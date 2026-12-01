import { PRIORITY_LABEL, recoveryLabel } from "../engine/alerts";
import { AGENTS, agentName, departmentName, getAgent } from "../engine/catalog";
import { FLIGHT_STATUS_LABEL, flightBoard } from "../engine/flights";
import { appStatus } from "../engine/status";
import type { AgentId, Verdict } from "../engine/types";
import type { DecisionView, Model } from "./model";
import { canSee, canViewAgent } from "./permissions";
import * as repo from "./repo";
import { STATUS_LABEL } from "./report";

const SEVERITY_LABEL = { critical: "Critical", high: "High", medium: "Medium" } as const;
const VERDICT_RANK: Record<Verdict, number> = { not_viable: 3, risk: 2, unknown: 1, ok: 0 };
const VERDICT_LABEL: Record<Verdict, string> = { ok: "OK", risk: "Risk", not_viable: "Not viable", unknown: "Unknown" };

export interface IncidentOption {
  label: string;
  detail: string;
  figures: string;
  cost: string;
  state: "Recommended" | "Available" | "Blocked" | "Blocked, released";
  reason: string;
}

export interface Incident {
  number: number;
  id: string;
  title: string;
  severity: string;
  level: string;
  status: string;
  detail: string;
  raisedBy: string;
  department: string;
  solution: string;
  involved: {
    agents: { name: string; role: string }[];
    apps: { name: string; agent: string; status: string }[];
    departments: string[];
    aircraft: { id: string; type: string; deadline: string; state: string }[];
    flights: { number: number; aircraft: string; destination: string; departs: string; passengers: number; crew: string; importance: string; state: string }[];
    crews: string[];
  };
  decision: null | {
    title: string;
    summary: string;
    decides: string;
    status: string;
    recommended: string;
    confidence: string;
    deadline: string;
    options: IncidentOption[];
    outcome: string;
    assumptions: string[];
  };
}

export interface IncidentReport {
  generatedAt: string;
  scope: string;
  title: string;
  clock: string;
  preparedFor: string;
  summary: { open: number; critical: number; decisionsOpen: number; aircraftBlocked: number; agentsOnline: number; agentsTotal: number };
  incidents: Incident[];
  otherDecisions: { title: string; decides: string; status: string; recommended: string }[];
  aircraft: { id: string; type: string; deadline: string; state: string }[];
  agents: { name: string; status: string; notes: string }[];
  indicators: { label: string; value: string }[];
  audit: repo.AuditEntry[];
}

function optionList(d: DecisionView): IncidentOption[] {
  return d.options.map((o) => {
    const figures = [o.flightMinutes !== null ? `Flight ${o.flightMinutes} min` : "", o.fuelMarginMin !== null ? `Fuel margin ${o.fuelMarginMin} min` : ""].filter(Boolean).join(", ");
    const state = o.effectiveBlocked ? "Blocked" : o.release ? "Blocked, released" : o.id === d.recommendedOptionId ? "Recommended" : "Available";
    return { label: o.label, detail: o.description, figures: figures || "-", cost: o.cost, state, reason: o.blockReason && (o.blocked || o.effectiveBlocked) ? o.blockReason : "" };
  });
}

function outcome(d: DecisionView): string {
  if (d.escalation) return `Escalated by ${d.escalation.by}: ${d.escalation.reason}`;
  if (d.status === "needs_review" && d.record) return `${d.record.by} accepted "${d.record.optionLabel}", but inputs changed since: needs a new decision.`;
  if (d.record) {
    const what = d.record.status === "rejected" ? "Rejected" : `Accepted "${d.record.optionLabel}"`;
    return `${what} by ${d.record.by} on ${d.record.at.replace("T", " ").slice(0, 16)}${d.record.comment ? `. Comment: ${d.record.comment}` : ""}`;
  }
  return "No decision yet.";
}

/** Aircraft ids (A31) and crew ids (C31) named in a piece of text. */
const idsIn = (text: string, letter: "A" | "C") => [...new Set(text.match(new RegExp(`\\b${letter}\\d{2}\\b`, "g")) ?? [])];

export function buildIncidentReport(model: Model, user: repo.User, onlyIssueId?: string): IncidentReport {
  const blockedIds = new Set(model.aircraft.filter((a) => a.blocked).map((a) => a.aircraftId));
  const board = flightBoard(blockedIds);
  const aircraftState = (a: Model["aircraft"][number]) => (a.blocked ? "Next departure blocked" : a.cleared ? `Cleared by ${a.cleared.by}` : "Watch");
  const sevRank = { critical: 0, high: 1, medium: 2 } as const;

  const visibleIssues = model.issues
    .filter((i) => canSee(user, i.visibleTo) && (!onlyIssueId || i.id === onlyIssueId))
    .sort((a, b) => Number(a.resolved) - Number(b.resolved) || sevRank[a.severity] - sevRank[b.severity]);

  const used = new Set<string>();
  const incidents: Incident[] = visibleIssues.map((i, n) => {
    const d = i.decisionId ? model.decisions.find((x) => x.id === i.decisionId && canSee(user, x.visibleTo)) ?? null : null;
    if (d) used.add(d.id);
    const text = `${i.title} ${i.detail} ${i.suggestion} ${d ? `${d.subject} ${d.summary}` : ""}`;
    const aircraftIds = idsIn(text, "A");
    const crewIds = idsIn(text, "C");

    const agentRoles = new Map<AgentId, string>([[i.agentId, "Raised the problem"]]);
    if (d) {
      if (!agentRoles.has(d.agentId)) agentRoles.set(d.agentId, "Prepared the suggestion");
      const worst = new Map<AgentId, Verdict>();
      for (const o of d.options) for (const c of o.checks) if (!worst.has(c.agentId) || VERDICT_RANK[c.verdict] > VERDICT_RANK[worst.get(c.agentId)!]) worst.set(c.agentId, c.verdict);
      for (const [id, v] of worst) agentRoles.set(id, `${agentRoles.get(id) ? `${agentRoles.get(id)}; ` : ""}Checked the options (worst verdict: ${VERDICT_LABEL[v]})`);
    }
    const owner = getAgent(i.agentId);
    const departments = new Set<string>([owner.departmentId]);
    if (d) {
      departments.add(d.approver);
      for (const o of d.options) for (const c of o.checks) departments.add(getAgent(c.agentId).departmentId);
    }

    return {
      number: n + 1,
      id: i.id,
      title: i.title,
      severity: SEVERITY_LABEL[i.severity],
      level: PRIORITY_LABEL[i.priority],
      status: i.resolved ? "Resolved" : "Open",
      detail: i.detail,
      raisedBy: owner.name,
      department: departmentName(owner.departmentId),
      solution: i.suggestion,
      involved: {
        agents: [...agentRoles].map(([id, role]) => ({ name: agentName(id), role })),
        apps: owner.apps.map((a) => ({ name: a.name, agent: owner.name, status: appStatus(model.settings.apps[a.id]) })),
        departments: [...departments].map((x) => departmentName(x as never)),
        aircraft: model.aircraft.filter((a) => aircraftIds.includes(a.aircraftId)).map((a) => ({ id: a.aircraftId, type: a.type, deadline: a.deadline, state: `${aircraftState(a)}, ${recoveryLabel(a.recoveryPriority).toLowerCase()}` })),
        flights: board
          .filter((f) => aircraftIds.includes(f.aircraftId) || crewIds.includes(f.crew))
          .map((f) => ({ number: f.number, aircraft: f.aircraftId, destination: f.destination, departs: f.departLabel, passengers: f.passengers, crew: f.crew, importance: recoveryLabel(f.priority) || "-", state: FLIGHT_STATUS_LABEL[f.status] })),
        crews: crewIds,
      },
      decision: d
        ? {
            title: d.title,
            summary: d.summary,
            decides: d.escalation ? "Administrator" : departmentName(d.approver),
            status: STATUS_LABEL[d.status],
            recommended: d.options.find((o) => o.id === d.recommendedOptionId)?.label ?? "No recommendation",
            confidence: d.recommendedOptionId ? d.confidence.toFixed(2) : "-",
            deadline: d.deadline ?? "-",
            options: optionList(d),
            outcome: outcome(d),
            assumptions: d.assumptions,
          }
        : null,
    };
  });

  const otherDecisions = onlyIssueId
    ? []
    : model.decisions
        .filter((d) => canSee(user, d.visibleTo) && !used.has(d.id))
        .map((d) => ({ title: d.title, decides: d.escalation ? "Administrator" : departmentName(d.approver), status: STATUS_LABEL[d.status], recommended: d.options.find((o) => o.id === d.recommendedOptionId)?.label ?? "No recommendation" }));

  const admin = user.level === "admin";
  const open = incidents.filter((x) => x.status === "Open");
  return {
    generatedAt: new Date().toISOString(),
    scope: admin ? "All departments" : departmentName(user.departmentId),
    title: model.scenario.title,
    clock: model.scenario.clock,
    preparedFor: `${user.name}, ${departmentName(user.departmentId)}`,
    summary: {
      open: open.length,
      critical: open.filter((x) => x.severity === "Critical").length,
      decisionsOpen: model.decisions.filter((d) => d.pending && canSee(user, d.visibleTo)).length,
      aircraftBlocked: blockedIds.size,
      agentsOnline: AGENTS.filter((a) => model.states[a.id].status === "online").length,
      agentsTotal: AGENTS.length,
    },
    incidents,
    otherDecisions,
    aircraft: onlyIssueId ? [] : model.aircraft.map((a) => ({ id: a.aircraftId, type: a.type, deadline: a.deadline, state: `${aircraftState(a)}, ${recoveryLabel(a.recoveryPriority).toLowerCase()}` })),
    agents: onlyIssueId ? [] : AGENTS.filter((a) => canViewAgent(user, a.id)).map((a) => ({ name: a.name, status: model.states[a.id].status, notes: model.states[a.id].reasons.join(" ") })),
    indicators: onlyIssueId ? [] : model.scenario.indicators,
    audit: onlyIssueId ? [] : repo.auditEntries({ departmentId: admin ? undefined : user.departmentId }).slice(0, 25),
  };
}
