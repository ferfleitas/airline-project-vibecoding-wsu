import { readSettings } from "@/lib/agent-store";
import type { SettingsLogEntry } from "@/lib/console-settings";
import { loadSeed } from "@/lib/load-seed";
import type { NotificationItem } from "@/lib/notification-types";
import { openConflicts, type OpenConflict } from "@/lib/open-conflicts";

const CONFLICT_LIMIT = 8;

const GROUND_STOP_LOG = "Ground stop was recorded locally.";
const OPEN_CONFLICTS_LOG = "Open conflicts were recorded locally.";
const AGENTS_PAUSED_LOG = "Agents paused was recorded locally.";
const CHANNEL_TEST_LOG = "Simulated. Nothing was sent to ";

export function listNotifications(): NotificationItem[] {
  const conflicts = readConflicts();
  const shown = conflicts.slice(0, CONFLICT_LIMIT).map(conflictItem);
  const rest = conflicts.length > CONFLICT_LIMIT ? [allApprovals(conflicts.length)] : [];
  const logged = [...readSettings().log].sort(byNewest).map(logItem);
  return [...shown, ...rest, ...logged];
}

function readConflicts(): OpenConflict[] {
  try {
    return openConflicts(loadSeed());
  } catch {
    return [];
  }
}

function conflictItem(conflict: OpenConflict): NotificationItem {
  return {
    id: `conflict:${conflict.id}`,
    title: conflict.title,
    detail: conflict.summary,
    at: "",
    href: `/desk?conflict=${encodeURIComponent(conflict.id)}`,
  };
}

function allApprovals(count: number): NotificationItem {
  return {
    id: "all-approvals",
    title: "All approvals",
    detail: `${count} open`,
    at: "",
    href: "/desk",
  };
}

function logItem(entry: SettingsLogEntry): NotificationItem {
  return {
    id: `log:${entry.id}`,
    title: logTitle(entry.message),
    detail: entry.message,
    at: entry.at,
    href: logHref(entry.message),
  };
}

function logTitle(message: string): string {
  if (message.includes(GROUND_STOP_LOG)) return "Ground stop";
  if (message.includes(OPEN_CONFLICTS_LOG)) return "Open conflicts";
  if (message.includes(AGENTS_PAUSED_LOG)) return "Agents paused";
  if (message.startsWith(CHANNEL_TEST_LOG)) return "Channel test";
  return "Local notice";
}

function logHref(message: string): string {
  if (message.includes(GROUND_STOP_LOG)) return "/";
  if (message.includes(OPEN_CONFLICTS_LOG)) return "/desk";
  if (message.includes(AGENTS_PAUSED_LOG)) return "/agents";
  if (message.startsWith(CHANNEL_TEST_LOG)) return "/settings#log";
  return "/settings#log";
}

function byNewest(left: SettingsLogEntry, right: SettingsLogEntry): number {
  return right.at.localeCompare(left.at);
}
