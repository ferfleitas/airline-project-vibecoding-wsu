import { DEPARTMENTS } from "./catalog";
import type { DepartmentId, Priority } from "./types";

export const PRIORITIES: Priority[] = ["P0", "P1", "P2", "P3"];

/** Plain names shown to people. The P0 to P3 codes stay in the specification and the stored settings only. */
export const PRIORITY_LABEL: Record<Priority, string> = { P0: "Emergency", P1: "Urgent", P2: "Important", P3: "For information" };

export const PRIORITY_MEANING: Record<Priority, string> = {
  P0: "Act now: imminent safety risk, or an airborne fuel or medical emergency. Wake someone up.",
  P1: "Act within minutes: a blocked decision, crew or maintenance time running out, a ramp stop or a diversion.",
  P2: "Act within the hour: a large disruption, many passengers to rebook or a shortage of vendors.",
  P3: "No action needed: routine summaries, forecasts and analytics.",
};

/** Flight and aircraft recovery priority (P1 to P4 in the source data). */
export const RECOVERY_LABEL: Record<string, string> = { P1: "Top priority", P2: "High priority", P3: "Normal priority", P4: "Low priority" };
export const recoveryLabel = (code: string) => RECOVERY_LABEL[code] ?? code;

export const ALERT_CHANNELS = [
  { id: "dashboard", label: "Dashboard" },
  { id: "pager", label: "On-call pager" },
  { id: "sms", label: "SMS (no sensitive data)" },
  { id: "team_chat", label: "Approved team chat" },
  { id: "email", label: "Email" },
] as const;

/** Channels each priority must keep, and channels it may never use (rules G16, G17). */
export function channelRule(priority: Priority, channel: string): "required" | "forbidden" | "optional" {
  if (channel === "dashboard") return "required";
  if (channel === "pager" && (priority === "P0" || priority === "P1")) return "required";
  if (priority === "P0" && (channel === "email" || channel === "team_chat" || channel === "sms")) return "forbidden";
  return "optional";
}

export interface DepartmentAlerts {
  recipients: string;
  backupName: string;
  backupChannel: "pager" | "phone" | "sms" | "email";
}

export interface AlertSettings {
  /** Seconds a person has to acknowledge. 0 means no acknowledgment needed (For information only). */
  ackSeconds: Record<Priority, number>;
  channels: Record<Priority, string[]>;
  departments: Record<DepartmentId, DepartmentAlerts>;
}

export function defaultAlertSettings(): AlertSettings {
  return {
    ackSeconds: { P0: 30, P1: 120, P2: 600, P3: 0 },
    channels: {
      P0: ["dashboard", "pager"],
      P1: ["dashboard", "pager"],
      P2: ["dashboard", "team_chat"],
      P3: ["dashboard", "email"],
    },
    departments: Object.fromEntries(
      DEPARTMENTS.map((d) => [
        d.id,
        { recipients: `${d.name} duty manager`, backupName: `${d.name} backup contact`, backupChannel: "phone" },
      ]),
    ) as Record<DepartmentId, DepartmentAlerts>,
  };
}

export function validateAlertSettings(next: AlertSettings): string | null {
  const { P0, P1, P2, P3 } = next.ackSeconds;
  if (![P0, P1, P2, P3].every((n) => Number.isInteger(n) && n >= 0)) return "Response times must be whole seconds.";
  if (P0 < 10 || P0 > 300) return "Emergency response time must be between 10 and 300 seconds.";
  if (P1 < P0 || P2 < P1) return "Response times must not get shorter as the level drops (Emergency ≤ Urgent ≤ Important).";
  if (P2 > 86400) return "Important response time must be at most 24 hours.";
  if (P3 !== 0 && P3 < P2) return "For information must be 0 (no acknowledgment) or at least the Important time.";
  for (const priority of PRIORITIES) {
    for (const channel of ALERT_CHANNELS) {
      const rule = channelRule(priority, channel.id);
      const on = next.channels[priority].includes(channel.id);
      if (rule === "required" && !on) return `${PRIORITY_LABEL[priority]} must keep the ${channel.label} channel.`;
      if (rule === "forbidden" && on) return `${PRIORITY_LABEL[priority]} cannot use ${channel.label}: use the dashboard, pager and direct voice.`;
    }
    if (next.channels[priority].some((c) => !ALERT_CHANNELS.some((a) => a.id === c))) return "Unknown channel.";
  }
  for (const dept of DEPARTMENTS) {
    const entry = next.departments[dept.id];
    if (!entry.recipients.trim()) return `${dept.name}: add at least one recipient.`;
    if (!entry.backupName.trim()) return `${dept.name}: a backup contact is required (rule G20).`;
  }
  return null;
}
