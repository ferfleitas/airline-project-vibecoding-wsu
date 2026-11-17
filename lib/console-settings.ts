export const THEMES = ["light", "dark"] as const;
export type SettingsTheme = (typeof THEMES)[number];

export const NOTIFICATION_KINDS = ["groundStop", "openConflicts", "agentsPaused"] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export const CHANNEL_KINDS = ["email", "phone", "slack", "teams", "telegram"] as const;
export type ChannelKind = (typeof CHANNEL_KINDS)[number];

export interface SettingsChannel {
  id: string;
  kind: ChannelKind;
  destination: string;
  enabled: boolean;
}

export interface SettingsLogEntry {
  id: string;
  at: string;
  message: string;
}

export interface NotificationFlags {
  groundStop: boolean;
  openConflicts: boolean;
  agentsPaused: boolean;
}

export interface ConsoleSettings {
  theme: SettingsTheme;
  notifications: NotificationFlags;
  channels: SettingsChannel[];
  log: SettingsLogEntry[];
}

export const CHANNEL_OPTIONS: { kind: ChannelKind; label: string; placeholder: string }[] = [
  { kind: "email", label: "Email", placeholder: "name@station.example" },
  { kind: "phone", label: "Phone", placeholder: "+1 816 555 0100" },
  { kind: "slack", label: "Slack", placeholder: "#ops or @handle" },
  { kind: "teams", label: "Microsoft Teams", placeholder: "channel or @handle" },
  { kind: "telegram", label: "Telegram", placeholder: "@handle" },
];

export const NOTIFICATION_OPTIONS: { kind: NotificationKind; label: string }[] = [
  { kind: "groundStop", label: "Ground stop" },
  { kind: "openConflicts", label: "Open conflicts" },
  { kind: "agentsPaused", label: "Agents paused" },
];

const MAX_CHANNELS = 24;
const MAX_LOG = 40;
const MAX_ID = 80;
const MAX_DESTINATION = 120;
const MAX_MESSAGE = 400;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isTheme(value: unknown): value is SettingsTheme {
  return value === "light" || value === "dark";
}

function isNotificationKind(value: unknown): value is NotificationKind {
  return value === "groundStop" || value === "openConflicts" || value === "agentsPaused";
}

export function isChannelKind(value: unknown): value is ChannelKind {
  return value === "email" || value === "phone" || value === "slack" || value === "teams" || value === "telegram";
}

function readString(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > max) return null;
  return trimmed;
}

function destinationAllowed(kind: ChannelKind, destination: string): boolean {
  if (destination.length > MAX_DESTINATION) return false;
  if (kind === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destination);
  if (kind === "phone") {
    const digits = destination.replace(/\D/g, "");
    return digits.length >= 7 && digits.length <= 15 && /^\+?[\d\s().-]+$/.test(destination);
  }
  return /^[\p{L}\p{N}][\p{L}\p{N}@#._+\- ]{0,79}$/u.test(destination);
}

function destinationHint(kind: ChannelKind): string {
  if (kind === "email") return "Enter an email address. Nothing will be sent.";
  if (kind === "phone") return "Enter a phone number. Nothing will be sent.";
  return "Enter a handle. Nothing will be sent.";
}

function parseChannel(value: unknown): SettingsChannel | null {
  if (!isRecord(value) || !isChannelKind(value.kind) || typeof value.enabled !== "boolean") return null;
  const id = readString(value.id, MAX_ID);
  const destination = readString(value.destination, MAX_DESTINATION);
  if (!id || !destination || !destinationAllowed(value.kind, destination)) return null;
  return { id, kind: value.kind, destination, enabled: value.enabled };
}

function parseLog(value: unknown): SettingsLogEntry | null {
  if (!isRecord(value)) return null;
  const id = readString(value.id, MAX_ID);
  const at = readString(value.at, 40);
  const message = readString(value.message, MAX_MESSAGE);
  if (!id || !at || !message) return null;
  return { id, at, message };
}

export function defaultSettings(): ConsoleSettings {
  return {
    theme: "light",
    notifications: {
      groundStop: false,
      openConflicts: false,
      agentsPaused: false,
    },
    channels: [],
    log: [],
  };
}

export function parseSettings(value: unknown): ConsoleSettings {
  const base = defaultSettings();
  if (!isRecord(value)) return base;
  const notifications = isRecord(value.notifications) ? value.notifications : {};
  const channels = Array.isArray(value.channels)
    ? value.channels.flatMap((item) => {
      const channel = parseChannel(item);
      return channel ? [channel] : [];
    }).slice(0, MAX_CHANNELS)
    : [];
  const log = Array.isArray(value.log)
    ? value.log.flatMap((item) => {
      const entry = parseLog(item);
      return entry ? [entry] : [];
    }).slice(0, MAX_LOG)
    : [];
  return {
    theme: isTheme(value.theme) ? value.theme : base.theme,
    notifications: {
      groundStop: typeof notifications.groundStop === "boolean" ? notifications.groundStop : false,
      openConflicts: typeof notifications.openConflicts === "boolean" ? notifications.openConflicts : false,
      agentsPaused: typeof notifications.agentsPaused === "boolean" ? notifications.agentsPaused : false,
    },
    channels,
    log,
  };
}

function withLog(settings: ConsoleSettings, message: string): ConsoleSettings {
  const entry: SettingsLogEntry = {
    id: globalThis.crypto.randomUUID(),
    at: new Date().toISOString(),
    message,
  };
  return { ...settings, log: [entry, ...settings.log].slice(0, MAX_LOG) };
}

function channelById(settings: ConsoleSettings, id: string): SettingsChannel {
  const channel = settings.channels.find((item) => item.id === id);
  if (!channel) throw new Error("That channel is not on this console.");
  return channel;
}

const NOTICE: Record<NotificationKind, string> = {
  groundStop: "Simulated. Nothing was sent. Ground stop was recorded locally.",
  openConflicts: "Simulated. Nothing was sent. Open conflicts were recorded locally.",
  agentsPaused: "Simulated. Nothing was sent. Agents paused was recorded locally.",
};

export function applySettingsCommand(current: ConsoleSettings, command: unknown): ConsoleSettings {
  if (!isRecord(command) || typeof command.action !== "string") {
    throw new Error("Settings change must be a JSON object.");
  }

  if (command.action === "set-theme") {
    if (!isTheme(command.theme)) throw new Error("Theme must be light or dark.");
    return { ...current, theme: command.theme };
  }

  if (command.action === "set-notification") {
    if (!isNotificationKind(command.kind)) throw new Error("Unknown notification.");
    if (typeof command.enabled !== "boolean") throw new Error("Notification must be on or off.");
    const enabled = command.enabled;
    const kind = command.kind;
    const notifications: NotificationFlags = {
      groundStop: kind === "groundStop" ? enabled : current.notifications.groundStop,
      openConflicts: kind === "openConflicts" ? enabled : current.notifications.openConflicts,
      agentsPaused: kind === "agentsPaused" ? enabled : current.notifications.agentsPaused,
    };
    const next: ConsoleSettings = { ...current, notifications };
    if (!enabled) return next;
    return withLog(next, NOTICE[kind]);
  }

  if (command.action === "add-channel") {
    if (!isChannelKind(command.kind)) throw new Error("Channel type must be email, phone, Slack, Teams, or Telegram.");
    if (typeof command.destination !== "string") throw new Error("Add a destination.");
    const destination = command.destination.trim();
    const kind = command.kind;
    if (!destinationAllowed(kind, destination)) throw new Error(destinationHint(kind));
    if (current.channels.length >= MAX_CHANNELS) throw new Error("This console already has the maximum number of channels.");
    const duplicate = current.channels.some((item) => item.kind === kind && item.destination.toLowerCase() === destination.toLowerCase());
    if (duplicate) throw new Error("That channel is already on the list.");
    const channel: SettingsChannel = {
      id: globalThis.crypto.randomUUID(),
      kind,
      destination,
      enabled: true,
    };
    return { ...current, channels: [...current.channels, channel] };
  }

  if (command.action === "set-channel") {
    const id = readString(command.id, MAX_ID);
    if (!id) throw new Error("Channel id is missing.");
    if (typeof command.enabled !== "boolean") throw new Error("Channel must be on or off.");
    const enabled = command.enabled;
    channelById(current, id);
    return {
      ...current,
      channels: current.channels.map((item) => (item.id === id ? { ...item, enabled } : item)),
    };
  }

  if (command.action === "remove-channel") {
    const id = readString(command.id, MAX_ID);
    if (!id) throw new Error("Channel id is missing.");
    channelById(current, id);
    return { ...current, channels: current.channels.filter((item) => item.id !== id) };
  }

  if (command.action === "send-test") {
    const id = readString(command.id, MAX_ID);
    if (!id) throw new Error("Channel id is missing.");
    const channel = channelById(current, id);
    if (!channel.enabled) throw new Error("Turn the channel on before a simulated test.");
    return withLog(current, `Simulated. Nothing was sent to ${channel.destination}.`);
  }

  throw new Error("Unknown settings change.");
}
