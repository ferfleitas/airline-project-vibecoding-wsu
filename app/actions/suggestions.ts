"use server";

import { requireUser } from "@/lib/server/auth";
import { finish, text } from "@/lib/server/forms";
import * as suggestions from "@/lib/server/services/suggestions";

export async function decide(formData: FormData): Promise<void> {
  const user = await requireUser();
  finish(
    formData,
    suggestions.decide(user, {
      decisionId: text(formData, "decisionId"),
      mode: text(formData, "mode"),
      optionId: text(formData, "optionId"),
      comment: text(formData, "comment"),
      fingerprint: text(formData, "fingerprint"),
    }),
  );
}

export async function releaseBlock(formData: FormData): Promise<void> {
  const user = await requireUser();
  finish(formData, suggestions.releaseBlock(user, text(formData, "decisionId"), text(formData, "optionId"), text(formData, "reason")));
}

export async function clearAircraft(formData: FormData): Promise<void> {
  const user = await requireUser();
  finish(formData, suggestions.clearAircraft(user, text(formData, "aircraftId"), text(formData, "reason")));
}

export async function acknowledge(formData: FormData): Promise<void> {
  const user = await requireUser();
  finish(formData, suggestions.acknowledge(user, text(formData, "notificationId") || undefined));
}

export async function resetScenario(formData: FormData): Promise<void> {
  const user = await requireUser();
  finish(formData, suggestions.resetScenario(user));
}
