"use server";

import { ALERT_CHANNELS, PRIORITIES, channelRule, type AlertSettings, type DepartmentAlerts } from "@/lib/engine/alerts";
import { DEPARTMENTS, findAgent } from "@/lib/engine/catalog";
import { PARAM_DEFS, type AgentSettings, type AppSettings } from "@/lib/engine/settings";
import type { Autonomy } from "@/lib/engine/types";
import { requireUser } from "@/lib/server/auth";
import { checked, finish, num, text } from "@/lib/server/forms";
import { PERMISSIONS, isAdmin, type PermissionMatrix } from "@/lib/server/permissions";
import * as settings from "@/lib/server/services/settings";

export async function saveParams(formData: FormData): Promise<void> {
  const user = await requireUser();
  const agentId = text(formData, "agentId");
  const values = Object.fromEntries(
    PARAM_DEFS.filter((d) => d.agentId === agentId && formData.has(`param:${d.key}`)).map((d) => [d.key, num(formData, `param:${d.key}`)]),
  );
  finish(formData, settings.saveParams(user, agentId, values, text(formData, "reason")));
}

export async function savePower(formData: FormData): Promise<void> {
  const user = await requireUser();
  finish(
    formData,
    settings.saveAgent(user, text(formData, "agentId"), { enabled: checked(formData, "enabled"), outage: checked(formData, "outage") }),
  );
}

export async function saveBehavior(formData: FormData): Promise<void> {
  const user = await requireUser();
  const agent = findAgent(text(formData, "agentId"));
  if (!agent) finish(formData, { ok: false, message: "Unknown agent." });
  const autonomy: Record<string, Autonomy> = {};
  for (const action of agent.actions) {
    const value = text(formData, `autonomy:${action.name}`);
    if (value) autonomy[action.name] = value as Autonomy;
  }
  // Unchecked boxes are not submitted, so every editable channel is read explicitly.
  const channels = Object.fromEntries(agent.channels.filter((c) => !c.locked).map((c) => [c.id, checked(formData, `channel:${c.id}`)]));
  const patch: Partial<AgentSettings> = { timeBudgetSec: num(formData, "timeBudgetSec"), autonomy, channels };
  finish(formData, settings.saveAgent(user, agent.id, patch));
}

export async function restoreAgent(formData: FormData): Promise<void> {
  const user = await requireUser();
  finish(formData, settings.restoreAgent(user, text(formData, "agentId")));
}

export async function saveApp(formData: FormData): Promise<void> {
  const user = await requireUser();
  const patch: Partial<AppSettings> = {
    enabled: checked(formData, "enabled"),
    maxAgeMin: num(formData, "maxAgeMin"),
  };
  // Disabled fields are not submitted, so only read the simulation controls from an administrator.
  if (isAdmin(user)) {
    patch.failed = checked(formData, "failed");
    patch.dataAgeMin = num(formData, "dataAgeMin");
  }
  finish(formData, settings.saveApp(user, text(formData, "appId"), patch));
}

export async function testApp(formData: FormData): Promise<void> {
  const user = await requireUser();
  finish(formData, settings.testApp(user, text(formData, "appId")));
}

export async function saveAlerts(formData: FormData): Promise<void> {
  const user = await requireUser();
  const next: AlertSettings = {
    ackSeconds: Object.fromEntries(PRIORITIES.map((p) => [p, num(formData, `ack:${p}`)])) as AlertSettings["ackSeconds"],
    channels: Object.fromEntries(
      PRIORITIES.map((p) => [
        p,
        ALERT_CHANNELS.filter((c) => channelRule(p, c.id) === "required" || checked(formData, `channel:${p}:${c.id}`)).map((c) => c.id),
      ]),
    ) as AlertSettings["channels"],
    departments: Object.fromEntries(
      DEPARTMENTS.map((d) => [
        d.id,
        {
          recipients: text(formData, `recipients:${d.id}`).slice(0, 200),
          backupName: text(formData, `backup:${d.id}`).slice(0, 100),
          backupChannel: (["pager", "phone", "sms", "email"].includes(text(formData, `backupChannel:${d.id}`))
            ? text(formData, `backupChannel:${d.id}`)
            : "phone") as DepartmentAlerts["backupChannel"],
        },
      ]),
    ) as AlertSettings["departments"],
  };
  finish(formData, settings.saveAlerts(user, next));
}

export async function savePermissions(formData: FormData): Promise<void> {
  const user = await requireUser();
  const pick = (level: "manager" | "viewer") => PERMISSIONS.filter((p) => checked(formData, `permission:${level}:${p.id}`)).map((p) => p.id);
  const next: PermissionMatrix = { manager: pick("manager"), viewer: pick("viewer") };
  finish(formData, settings.savePermissions(user, next));
}

export async function restoreGlobal(formData: FormData): Promise<void> {
  const user = await requireUser();
  const key = text(formData, "key") === "permissions" ? "permissions" : "alerts";
  finish(formData, settings.restoreGlobal(user, key));
}
