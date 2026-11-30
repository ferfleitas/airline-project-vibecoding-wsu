import { db, transaction } from "../db";
import { blockSignature, hash, loadModel, notificationsFor } from "../model";
import { canClearAircraft, canDecide, canEscalate, canReleaseBlock, canSee, isAdmin, type Actor } from "../permissions";
import * as repo from "../repo";
import { fail, log, ok, type Result } from "./result";

export interface DecideInput {
  decisionId: string;
  mode: string;
  optionId: string;
  comment: string;
  /** Version of the proposal the person was looking at. */
  fingerprint: string;
}

/** Accept an option, reject the suggestion, or escalate it to the administrator. */
export function decide(actor: Actor, input: DecideInput): Result {
  return transaction(db(), () => {
    const model = loadModel();
    const decision = model.decisions.find((d) => d.id === input.decisionId);
    if (!decision || !canSee(actor, decision.visibleTo)) return fail("Suggestion not found.");
    const comment = input.comment.slice(0, 500);
    const at = new Date().toISOString();

    if (input.mode === "escalate") {
      if (!canEscalate(actor, model.permissions, decision)) return fail("You cannot escalate this suggestion.");
      repo.saveEscalation(decision.id, { by: actor.name, at, reason: comment || "Sent to the administrator." });
      log(actor, "decision", "Escalated", decision.title, comment);
      return ok("Escalated. Only an administrator can decide it now.");
    }

    if (!canDecide(actor, model.permissions, decision)) return fail("You cannot decide this suggestion, or it is already closed.");
    if (input.fingerprint !== decision.fingerprint) {
      return fail("This suggestion changed while you were looking at it. Review it again.");
    }

    if (input.mode === "reject") {
      repo.saveDecision(decision.id, { status: "rejected", optionId: null, optionLabel: null, by: actor.name, at, comment, fingerprint: decision.fingerprint });
      log(actor, "decision", "Rejected", decision.title, comment);
      return ok("Suggestion rejected.");
    }

    if (input.mode === "accept") {
      const option = decision.options.find((o) => o.id === input.optionId);
      if (!option) return fail("Choose an option.");
      if (option.effectiveBlocked) return fail("That option is blocked. Only an administrator can release the block.");
      repo.saveDecision(decision.id, { status: "accepted", optionId: option.id, optionLabel: option.label, by: actor.name, at, comment, fingerprint: decision.fingerprint });
      log(actor, "decision", "Accepted", decision.title, `${option.label}. ${comment}`.trim());
      return ok("Decision recorded.");
    }

    return fail("Unknown action.");
  });
}

export function releaseBlock(actor: Actor, decisionId: string, optionId: string, reason: string): Result {
  if (!canReleaseBlock(actor)) return fail("Only an administrator can release a block.");
  const text = reason.trim().slice(0, 500);
  if (!text) return fail("Write the reason for releasing the block.");
  return transaction(db(), () => {
    const decision = loadModel().decisions.find((d) => d.id === decisionId);
    const option = decision?.options.find((o) => o.id === optionId);
    if (!decision || !option) return fail("Option not found.");
    if (!decision.pending) return fail("This suggestion is closed.");
    if (!option.effectiveBlocked) return fail("That option is not blocked.");
    repo.saveRelease(`${decision.id}:${option.id}`, { by: actor.name, at: new Date().toISOString(), reason: text, signature: blockSignature(option) });
    log(actor, "decision", "Released block", `${decision.title} → ${option.label}`, `${text} (Block: ${option.blockReason})`);
    return ok("Block released. The option can now be chosen.");
  });
}

export function clearAircraft(actor: Actor, aircraftId: string, reason: string): Result {
  return transaction(db(), () => {
    const model = loadModel();
    if (!canClearAircraft(actor, model.permissions)) return fail("You cannot clear aircraft.");
    const text = reason.trim().slice(0, 500);
    if (!text) return fail("Describe the inspection that was done.");
    const plane = model.aircraft.find((a) => a.aircraftId === aircraftId);
    if (!plane?.blocked) return fail("That aircraft is not blocked.");
    repo.saveClearance(aircraftId, { by: actor.name, at: new Date().toISOString(), reason: text, signature: hash(plane.blockReason) });
    log(actor, "decision", "Cleared aircraft", aircraftId, text);
    return ok(`${aircraftId} cleared for departure.`);
  });
}

/** Acknowledge one notification, or every visible one when no id is given. */
export function acknowledge(actor: Actor, notificationId?: string): Result {
  const visible = notificationsFor(loadModel(), actor).map((n) => n.id);
  const ids = notificationId ? visible.filter((id) => id === notificationId) : visible;
  if (ids.length === 0) return fail("Nothing to acknowledge.");
  transaction(db(), () => ids.forEach((id) => repo.markRead(actor.id, id)));
  return ok(ids.length === 1 ? "Alert acknowledged." : `${ids.length} alerts acknowledged.`);
}

export function resetScenario(actor: Actor): Result {
  if (!isAdmin(actor)) return fail("Only an administrator can restart the scenario.");
  transaction(db(), () => {
    repo.clearScenarioData();
    repo.setSetting("scenario.startedAt", new Date().toISOString(), actor.name);
    log(actor, "decision", "Restarted scenario", "MCI ground stop", "Decisions, releases, clearances and acknowledgments cleared.");
  });
  return ok("Scenario restarted. Settings, users and the audit log are kept.");
}
