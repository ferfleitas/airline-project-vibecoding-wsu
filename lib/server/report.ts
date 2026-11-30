import { agentName, departmentName, getAgent, AGENTS } from "../engine/catalog";
import type { DepartmentId } from "../engine/types";
import type { Model } from "./model";
import { canSee, canViewAgent, isAdmin } from "./permissions";
import * as repo from "./repo";

export const STATUS_LABEL = {
  pending: "Pending",
  escalated: "Escalated",
  accepted: "Accepted",
  rejected: "Rejected",
  needs_review: "Needs re-review",
} as const;

const INDICATOR_DEPARTMENTS: DepartmentId[] = ["coo", "operations", "customer", "finance", "network"];

export interface ReportData {
  generatedAt: string;
  scope: string;
  title: string;
  summary: string;
  agents: { name: string; status: string; notes: string }[];
  problems: { id: string; severity: string; title: string; agent: string; status: string; suggestion: string }[];
  decisions: { title: string; approver: string; status: string; recommended: string; chosen: string; decidedBy: string; comment: string; escalation: string }[];
  activity: { at: string; agent: string; description: string; held: boolean }[];
  audit: repo.AuditEntry[];
  indicators: { label: string; value: string }[];
}

export function buildReport(model: Model, user: repo.User): ReportData {
  const agents = AGENTS.filter((a) => canViewAgent(user, a.id)).map((a) => ({
    name: a.name,
    status: model.states[a.id].status,
    notes: model.states[a.id].reasons.join(" "),
  }));

  const decisions = model.decisions
    .filter((d) => canSee(user, d.visibleTo))
    .map((d) => ({
      title: d.title,
      approver: departmentName(d.approver),
      status: STATUS_LABEL[d.status],
      recommended: d.options.find((o) => o.id === d.recommendedOptionId)?.label ?? "No recommendation",
      chosen: d.record?.optionLabel ?? "—",
      decidedBy: d.record ? `${d.record.by} (${d.record.at})` : "—",
      comment: d.record?.comment || "—",
      escalation: d.escalation ? `${d.escalation.by}: ${d.escalation.reason}` : "—",
    }));

  const problems = model.issues
    .filter((i) => canSee(user, i.visibleTo))
    .map((i) => ({
      id: i.id,
      severity: i.severity,
      title: i.title,
      agent: agentName(i.agentId),
      status: i.resolved ? "Resolved" : "Open",
      suggestion: i.suggestion,
    }));

  const activity = model.scenario.activity
    .filter((a) => canSee(user, a.visibleTo))
    .map((a) => ({ at: a.at, agent: getAgent(a.agentId).name, description: a.description, held: a.held }));

  const audit = repo.auditEntries({ departmentId: isAdmin(user) ? undefined : user.departmentId });
  const open = problems.filter((p) => p.status === "Open").length;
  const pending = model.decisions.filter((d) => d.pending && canSee(user, d.visibleTo)).length;

  return {
    generatedAt: new Date().toISOString(),
    scope: isAdmin(user) ? "All departments" : departmentName(user.departmentId),
    title: model.scenario.title,
    summary: `${open} open problems of ${problems.length} visible. ${pending} open suggestions.`,
    agents,
    problems,
    decisions,
    activity,
    audit,
    indicators: isAdmin(user) || INDICATOR_DEPARTMENTS.includes(user.departmentId) ? model.scenario.indicators : [],
  };
}

const cell = (text: string) => text.replace(/\|/g, "\\|").replace(/\n/g, " ");

function table(head: string[], rows: string[][]): string[] {
  if (rows.length === 0) return ["None."];
  return [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.map(cell).join(" | ")} |`)];
}

export function reportToMarkdown(r: ReportData, user: repo.User): string {
  const lines = [
    `# Report: ${r.title}`,
    "",
    `- Scope: ${r.scope}`,
    `- Generated: ${r.generatedAt}`,
    `- User: ${user.name} (${departmentName(user.departmentId)})`,
    "",
    "## Summary",
    "",
    r.summary,
    "",
    "## Agents",
    "",
    ...table(["Agent", "Status", "Notes"], r.agents.map((a) => [a.name, a.status, a.notes || "—"])),
    "",
    "## Problems",
    "",
    ...table(["Severity", "Problem", "Agent", "Status", "Possible solution"], r.problems.map((p) => [p.severity, p.title, p.agent, p.status, p.suggestion])),
    "",
    "## Suggestions and decisions",
    "",
  ];
  for (const d of r.decisions) {
    lines.push(
      `### ${d.title}`,
      "",
      `- Approver: ${d.approver}`,
      `- Status: ${d.status}`,
      `- Agent recommendation: ${d.recommended}`,
      `- Chosen option: ${d.chosen}`,
      `- Decided by: ${d.decidedBy}`,
      `- Comment: ${d.comment}`,
      `- Escalation: ${d.escalation}`,
      "",
    );
  }
  lines.push("## Agent activity", "", ...table(["Time", "Agent", "Activity", "State"], r.activity.map((a) => [a.at, a.agent, a.description, a.held ? "Held for approval" : "Done"])), "");
  if (r.indicators.length) lines.push("## Network indicators", "", ...r.indicators.map((i) => `- ${i.label}: ${i.value}`), "");
  lines.push("## Audit log (latest first)", "", ...table(["Time", "Person", "Action", "Target", "Detail"], r.audit.map((a) => [a.at, a.actor, a.action, a.target, a.detail || "—"])), "");
  lines.push("_Synthetic exercise data. Agents are simulated and only recommend; people decide._");
  return lines.join("\n");
}
