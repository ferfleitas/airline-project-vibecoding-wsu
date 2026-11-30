import { agentLabel } from "../engine/agents";
import { PARAMS } from "../engine/config";
import type { Role } from "../engine/types";
import { canSee, type Model } from "./model";
import type { User } from "./store";

export interface ReportData {
  generatedAt: string;
  scope: string;
  title: string;
  summary: string;
  problems: { severity: string; title: string; agent: string; status: string; suggestion: string }[];
  decisions: {
    title: string;
    autonomy: string;
    approver: string;
    status: string;
    chosen: string;
    recommended: string;
    decidedBy: string;
    decidedAt: string;
    comment: string;
    escalation: string;
  }[];
  agentActions: { at: string; agent: string; action: string; reversible: boolean }[];
  releases: { what: string; by: string; at: string; reason: string }[];
  activity: { at: string; actor: string; action: string; target: string; detail: string }[];
  indicators: { label: string; value: string }[];
}

const SEVERITY_LABEL = { critica: "Crítica", alta: "Alta", media: "Media" } as const;
const ROLE_LABEL: Record<Role, string> = { admin: "Gerente", poo: "POO", maintenance: "Mantenimiento" };

function scopeFor(user: User): string {
  if (user.role === "admin") return "Completo (gerente)";
  if (user.role === "poo") return "Operaciones (POO)";
  return "Mantenimiento";
}

export function buildReport(model: Model, user: User): ReportData {
  const role = user.role;
  const optionLabel = (decisionId: string, optionId: string | null): string => {
    if (!optionId) return "—";
    const d = model.decisions.find((x) => x.id === decisionId);
    return d?.options.find((o) => o.id === optionId)?.label ?? optionId;
  };

  const decisions = model.decisions
    .filter((d) => canSee(role, d.visibleTo))
    .map((d) => ({
      title: d.title,
      autonomy: d.autonomy === "human_decides" ? "Decide el humano" : d.autonomy === "ai_recommends" ? "Recomienda el agente" : "Ejecuta el agente",
      approver: ROLE_LABEL[d.approverRole],
      status: d.status,
      chosen: optionLabel(d.id, d.chosenOptionId),
      recommended: d.recommendedOptionId ? optionLabel(d.id, d.recommendedOptionId) : "Sin recomendación",
      decidedBy: d.decidedBy ?? "—",
      decidedAt: d.decidedAt ?? "—",
      comment: d.comment ?? "—",
      escalation: d.escalation ? `${d.escalation.by}: ${d.escalation.reason}` : "—",
    }));

  const problems = model.issues
    .filter((i) => canSee(role, i.visibleTo))
    .map((i) => ({
      severity: SEVERITY_LABEL[i.severity],
      title: i.title,
      agent: agentLabel(i.agentId),
      status: i.resolved ? "Resuelto" : "Abierto",
      suggestion: i.suggestion,
    }));

  const agentActions = model.scenario.executed
    .filter((e) => canSee(role, e.visibleTo))
    .map((e) => ({ at: e.at, agent: agentLabel(e.agentId), action: e.action, reversible: e.reversible }));

  const releases: ReportData["releases"] = [];
  for (const [key, rel] of Object.entries(model.state.releases)) {
    const [decisionId, optionId] = key.split(":");
    const d = model.decisions.find((x) => x.id === decisionId);
    if (!d || !canSee(role, d.visibleTo)) continue;
    releases.push({ what: `${d.title} → ${optionLabel(d.id, optionId)}`, by: rel.by, at: rel.at, reason: rel.reason });
  }
  for (const [aircraftId, rel] of Object.entries(model.state.aircraftCleared)) {
    if (role !== "admin" && role !== "maintenance") continue;
    releases.push({ what: `Despacho de ${aircraftId}`, by: rel.by, at: rel.at, reason: rel.reason });
  }

  const activity = model.state.log
    .filter((l) => role === "admin" || l.role === role)
    .map((l) => ({ at: l.at, actor: l.actor, action: l.action, target: l.target, detail: l.detail }));

  const indicators = role === "maintenance" ? [] : model.scenario.indicators;

  const open = problems.filter((p) => p.status === "Abierto").length;
  const pending = decisions.filter((d) => d.status === "pendiente" || d.status === "escalada").length;

  return {
    generatedAt: new Date().toISOString(),
    scope: scopeFor(user),
    title: model.scenario.title,
    summary: `${open} problemas abiertos de ${problems.length} visibles. ${pending} decisiones pendientes. Combustible de referencia: ${PARAMS.fuelFlexMinutes} min.`,
    problems,
    decisions,
    agentActions,
    releases,
    activity,
    indicators,
  };
}

function cell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\n/g, " ");
}

export function reportToMarkdown(r: ReportData, user: User): string {
  const lines: string[] = [];
  lines.push(`# Reporte: ${r.title}`);
  lines.push("");
  lines.push(`- Alcance: ${r.scope}`);
  lines.push(`- Generado: ${r.generatedAt}`);
  lines.push(`- Usuario: ${user.name} (${ROLE_LABEL[user.role]})`);
  lines.push("");
  lines.push(`## Resumen`);
  lines.push("");
  lines.push(r.summary);
  lines.push("");

  lines.push(`## Problemas`);
  lines.push("");
  lines.push("| Severidad | Problema | Agente | Estado | Solución posible |");
  lines.push("|---|---|---|---|---|");
  for (const p of r.problems) lines.push(`| ${cell(p.severity)} | ${cell(p.title)} | ${cell(p.agent)} | ${p.status} | ${cell(p.suggestion)} |`);
  lines.push("");

  lines.push(`## Decisiones`);
  lines.push("");
  for (const d of r.decisions) {
    lines.push(`### ${d.title}`);
    lines.push("");
    lines.push(`- Autonomía: ${d.autonomy}`);
    lines.push(`- Aprueba: ${d.approver}`);
    lines.push(`- Estado: ${d.status}`);
    lines.push(`- Recomendación del agente: ${d.recommended}`);
    lines.push(`- Opción elegida: ${d.chosen}`);
    lines.push(`- Decidido por: ${d.decidedBy} ${d.decidedAt !== "—" ? `(${d.decidedAt})` : ""}`);
    lines.push(`- Comentario: ${d.comment}`);
    lines.push(`- Escalamiento: ${d.escalation}`);
    lines.push("");
  }

  lines.push(`## Acciones de agentes`);
  lines.push("");
  lines.push("| Hora | Agente | Acción | Reversible |");
  lines.push("|---|---|---|---|");
  for (const a of r.agentActions) lines.push(`| ${a.at} | ${cell(a.agent)} | ${cell(a.action)} | ${a.reversible ? "Sí" : "No"} |`);
  lines.push("");

  lines.push(`## Bloqueos liberados y despachos autorizados`);
  lines.push("");
  if (r.releases.length === 0) lines.push("Ninguno.");
  for (const x of r.releases) lines.push(`- ${x.what}: ${x.by} (${x.at}). Motivo: ${x.reason}`);
  lines.push("");

  if (r.indicators.length > 0) {
    lines.push(`## Indicadores de red`);
    lines.push("");
    for (const i of r.indicators) lines.push(`- ${i.label}: ${i.value}`);
    lines.push("");
  }

  lines.push(`## Bitácora`);
  lines.push("");
  if (r.activity.length === 0) lines.push("Sin acciones humanas registradas.");
  for (const a of r.activity) lines.push(`- ${a.at} · ${a.actor}: ${a.action} (${a.target}). ${a.detail}`);
  lines.push("");

  lines.push("_Datos sintéticos del ejercicio. Los agentes solo recomiendan; las decisiones son humanas._");
  return lines.join("\n");
}
