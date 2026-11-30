import type { Actor } from "../permissions";
import { addAudit } from "../repo";

export interface Result {
  ok: boolean;
  message: string;
}

export const ok = (message: string): Result => ({ ok: true, message });
export const fail = (message: string): Result => ({ ok: false, message });

export function log(actor: Actor, category: "decision" | "settings" | "users" | "access", action: string, target: string, detail = ""): void {
  addAudit({ actor: actor.name, departmentId: actor.departmentId, category, action, target, detail });
}
