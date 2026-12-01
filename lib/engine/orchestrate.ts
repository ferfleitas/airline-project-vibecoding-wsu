/**
 * Turns agent drafts into decisions: applies agent status (degradation_modes in
 * the spec), hard blocks, ranking, confidence and escalation.
 */
import { agentName, getAgent } from "./catalog";
import { effectiveAutonomy, type Context } from "./context";
import { AUTONOMY_RANK } from "./settings";
import { isDown, type AgentStates } from "./status";
import type { AgentId, Check, Decision, DecisionDraft, Option, OptionDraft, Verdict } from "./types";

/** Score weights used to rank options. Hard blocks are handled separately. */
const WEIGHT: Record<Verdict, number> = { ok: 2, unknown: 0, risk: -1, not_viable: -10 };

/** A "not viable" verdict from these agents removes the option (hard-block agents and the fuel feasibility filter). */
const BLOCKING_AGENTS = new Set<AgentId>(["safety_agent", "legal_agent", "maintenance_agent", "crew_scheduling_agent", "sw_operations_agent"]);

function applyStatus(checks: Check[], states: AgentStates): Check[] {
  return checks.map((c) => {
    const status = states[c.agentId].status;
    if (status === "offline" || status === "disabled") {
      return { ...c, verdict: "unknown", note: `Agent ${status}: a person must do this check.` };
    }
    if (status === "degraded" && c.verdict === "ok") {
      return { ...c, verdict: "unknown", note: `Stale data, not confirmed. Last reading: ${c.note}` };
    }
    return c;
  });
}

/** Hard-block agents that must fail closed for this option. */
function failClosed(draft: OptionDraft, humanOnly: boolean, states: AgentStates): { agentId: AgentId; reason: string }[] {
  const out: { agentId: AgentId; reason: string }[] = [];
  const involved = new Set(draft.checks.map((c) => c.agentId));
  for (const agentId of involved) {
    if (getAgent(agentId).hardBlock && isDown(states[agentId])) {
      out.push({ agentId, reason: `${agentName(agentId)} agent is ${states[agentId].status}: blocked until a person checks.` });
    }
  }
  const safety = states.safety_agent.status;
  if (safety === "degraded") {
    if (involved.has("safety_agent") || humanOnly) out.push({ agentId: "safety_agent", reason: "Safety data is stale: never act on stale safety data." });
  } else if (humanOnly && !involved.has("safety_agent") && (safety === "offline" || safety === "disabled")) {
    out.push({ agentId: "safety_agent", reason: `Safety agent is ${safety}: human decisions cannot proceed without a manual safety check.` });
  }
  return out;
}

function finalizeOption(draft: OptionDraft, humanOnly: boolean, states: AgentStates): Option {
  const checks = applyStatus(draft.checks, states);
  const verdictBlocks = checks
    .filter((c) => c.verdict === "not_viable" && BLOCKING_AGENTS.has(c.agentId))
    .map((c) => ({ agentId: c.agentId, reason: `${agentName(c.agentId)}: ${c.note}` }));
  const blocks = [...verdictBlocks, ...failClosed(draft, humanOnly, states)];
  const blocked = blocks.length > 0;
  const score = blocked ? -100 : checks.reduce((sum, c) => sum + WEIGHT[c.verdict], 0) + (draft.fuelMarginMin ?? 0) / 100;
  return {
    ...draft,
    checks,
    blocked,
    blockedBy: [...new Set(blocks.map((b) => b.agentId))],
    blockReason: blocked ? blocks.map((b) => b.reason).join(" ") : null,
    score: Math.round(score * 100) / 100,
  };
}

export function orchestrate(draft: DecisionDraft, ctx: Context, states: AgentStates): Decision {
  const { noRecommendation, minAutonomy = "ai_recommends", options: drafts, ...base } = draft;
  const actionLevel = effectiveAutonomy(ctx.settings, base.agentId, base.action);
  const autonomy = AUTONOMY_RANK[actionLevel] > AUTONOMY_RANK[minAutonomy] ? actionLevel : minAutonomy;
  const specLevel = getAgent(base.agentId).actions.find((a) => a.name === base.action)?.autonomy;
  // An administrator tightening an action to "person decides" moves it to the COO.
  const approver = actionLevel === "human_decides" && specLevel !== "human_decides" ? "coo" : base.approver;
  const humanOnly = autonomy === "human_decides";
  const options = drafts.map((o) => finalizeOption(o, humanOnly, states));

  const open = options.filter((o) => !o.blocked);
  const ownerDown = isDown(states[base.agentId]);
  const orchestratorDown = isDown(states.orchestrator_agent);
  const best = noRecommendation || ownerDown || orchestratorDown || open.length === 0
    ? null
    : open.reduce((a, b) => (b.score > a.score ? b : a));

  const stale = [...new Set(drafts.flatMap((o) => o.checks.map((c) => c.agentId)))].filter((id) => states[id].status === "degraded");

  let confidence = 0.5;
  let escalationReason: string | null = null;

  if (best) {
    const unknown = best.checks.filter((c) => c.verdict === "unknown");
    const risks = best.checks.filter((c) => c.verdict === "risk");
    const raw = 0.85 - 0.1 * unknown.length - 0.05 * risks.length - 0.05 * stale.length;
    confidence = Math.round(Math.max(0.3, Math.min(0.95, raw)) * 100) / 100;
    if (confidence < ctx.params.confidenceThreshold) {
      escalationReason = `Confidence ${confidence.toFixed(2)} is below ${ctx.params.confidenceThreshold.toFixed(2)}: missing data from ${unknown.map((c) => agentName(c.agentId)).join(", ") || "stale sources"}.`;
    }
  } else if (orchestratorDown) {
    escalationReason = "Orchestrator offline: no ranking. Work from the raw options.";
  } else if (ownerDown) {
    escalationReason = `${agentName(base.agentId)} agent is ${states[base.agentId].status}: no recommendation.`;
  } else if (open.length === 0) {
    escalationReason = "Every option is blocked. Only an administrator can release a block.";
  } else {
    escalationReason = "This is a human decision. The agent does not pick an option.";
  }

  if (stale.length && !escalationReason) {
    escalationReason = `Stale data from ${stale.map(agentName).join(", ")}: confirm before deciding.`;
  }
  if (humanOnly && !escalationReason) {
    escalationReason = "Human decision: the agent prepares options and a person chooses.";
  }

  return {
    ...base,
    approver,
    autonomy,
    visibleTo: [...new Set([...base.visibleTo, approver])],
    options,
    recommendedOptionId: best?.id ?? null,
    confidence,
    escalationReason,
    deadline: null,
    deadlineMinutes: null,
    lowConfidence: best !== null && confidence < ctx.params.confidenceThreshold,
  };
}
