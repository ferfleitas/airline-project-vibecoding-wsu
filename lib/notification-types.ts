export type NotificationItem = {
  id: string;
  title: string;
  detail: string;
  at: string;
  href: string;
};

export type NotificationList = {
  items: NotificationItem[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length > max) return null;
  return trimmed;
}

function isAppHref(value: string): boolean {
  return value.startsWith("/") && !value.startsWith("//") && !value.includes("\\") && !/\s/.test(value);
}

function readItem(value: unknown): NotificationItem | null {
  if (!isRecord(value)) return null;
  const id = readText(value.id, 120);
  const title = readText(value.title, 200);
  const detail = readText(value.detail, 500);
  const at = readText(value.at, 40);
  const href = readText(value.href, 200);
  if (!id || !title || detail === null || at === null || !href || !isAppHref(href)) return null;
  return { id, title, detail, at, href };
}

export function parseNotifications(value: unknown): NotificationList | null {
  if (!isRecord(value) || !Array.isArray(value.items)) return null;
  const items: NotificationItem[] = [];
  for (const entry of value.items) {
    const item = readItem(entry);
    if (item) items.push(item);
  }
  return { items };
}
