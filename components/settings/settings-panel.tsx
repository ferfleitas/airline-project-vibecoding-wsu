"use client";

import * as Switch from "@radix-ui/react-switch";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { AgentsSection } from "@/components/settings/agents-section";
import { ExportSection } from "@/components/settings/export-section";
import { paintTheme } from "@/components/settings/theme-class";
import { ConsoleShell } from "@/components/shell/console-shell";
import { Icon } from "@/components/shell/icon";
import { Button } from "@/components/ui/button";
import type { AgentEditorModel } from "@/lib/agent-profile";
import type { CustomAgent } from "@/lib/custom-agents";
import type { SpecifiedAgent } from "@/lib/specified-agents";
import {
  CHANNEL_OPTIONS,
  NOTIFICATION_OPTIONS,
  parseSettings,
  type ChannelKind,
  type ConsoleSettings,
  type NotificationKind,
  type SettingsChannel,
  type SettingsTheme,
} from "@/lib/console-settings";

type SettingsCommand =
  | { action: "set-theme"; theme: SettingsTheme }
  | { action: "set-notification"; kind: NotificationKind; enabled: boolean }
  | { action: "add-channel"; kind: ChannelKind; destination: string }
  | { action: "set-channel"; id: string; enabled: boolean }
  | { action: "remove-channel"; id: string }
  | { action: "send-test"; id: string };

const CHANNEL_ICON: Record<ChannelKind, string> = {
  email: "mail",
  phone: "call",
  slack: "tag",
  teams: "groups",
  telegram: "send",
};

function readError(body: unknown): string {
  if (typeof body === "object" && body !== null && "error" in body && typeof body.error === "string" && body.error.trim().length > 0) {
    return body.error;
  }
  return "Settings could not be saved on this console.";
}

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function channelLabel(kind: ChannelKind): string {
  return CHANNEL_OPTIONS.find((item) => item.kind === kind)?.label ?? kind;
}

export function SettingsPanel({
  initial,
  approvals,
  seats,
  customAgents,
  specified,
  strictRecommendOnly,
}: {
  initial: ConsoleSettings;
  approvals: number;
  seats: AgentEditorModel[] | null;
  customAgents: CustomAgent[];
  specified: SpecifiedAgent[];
  strictRecommendOnly: boolean;
}) {
  const [settings, setSettings] = useState(initial);
  const [kind, setKind] = useState<ChannelKind>("email");
  const [destination, setDestination] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const placeholder = CHANNEL_OPTIONS.find((item) => item.kind === kind)?.placeholder ?? "";

  useEffect(() => {
    paintTheme(settings.theme);
  }, [settings.theme]);

  async function save(command: SettingsCommand): Promise<boolean> {
    setError("");
    setPending(true);
    const previous = settings;
    if (command.action === "set-theme") paintTheme(command.theme);
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(command),
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        paintTheme(previous.theme);
        setError(readError(body));
        return false;
      }
      const next = parseSettings(body);
      setSettings(next);
      paintTheme(next.theme);
      return true;
    } catch {
      paintTheme(previous.theme);
      setError("Settings could not be saved on this console.");
      return false;
    } finally {
      setPending(false);
    }
  }

  async function onAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await save({ action: "add-channel", kind, destination });
    if (saved) setDestination("");
  }

  return (
    <ConsoleShell active="settings" approvals={approvals}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-5 lg:px-6">
        <header>
          <h1 className="text-[28px] font-semibold tracking-tight text-ink">Settings</h1>
          <p className="mt-1 max-w-2xl text-[13px] text-muted">
            Appearance, agents, notices, channels, and a JSON export.{" "}
            <Link href="/help#settings" className="font-semibold text-primary hover:underline">What stays on this console</Link>
          </p>
        </header>

        {error ? <p className="rounded-xl bg-critical-tint px-3 py-2 text-[13px] text-critical-ink" role="alert">{error}</p> : null}

        <section id="appearance" className="scroll-mt-16 rounded-2xl bg-canvas p-4 shadow-sm" aria-labelledby="appearance-title">
          <h2 id="appearance-title" className="text-[15px] font-semibold text-ink">Appearance</h2>
          <p className="mt-1 text-[12px] text-muted">Light is the default. Dark is saved on this console and kept after a refresh.</p>
          <div className="mt-3 inline-flex rounded-full bg-surface p-1" role="group" aria-label="Appearance">
            {(["light", "dark"] as const).map((theme) => {
              const selected = settings.theme === theme;
              return (
                <button
                  key={theme}
                  type="button"
                  aria-pressed={selected}
                  disabled={pending}
                  onClick={() => {
                    if (!selected) void save({ action: "set-theme", theme });
                  }}
                  className={`rounded-full px-4 py-1.5 text-[13px] font-semibold ${selected ? "bg-action text-on-action" : "text-muted hover:text-ink"}`}
                >
                  {theme === "light" ? "Light" : "Dark"}
                </button>
              );
            })}
          </div>
        </section>

        <AgentsSection seats={seats} custom={customAgents} specified={specified} strictRecommendOnly={strictRecommendOnly} />

        <section id="notifications" className="scroll-mt-16 rounded-2xl bg-canvas p-4 shadow-sm" aria-labelledby="notices-title">
          <h2 id="notices-title" className="text-[15px] font-semibold text-ink">Notifications</h2>
          <p className="mt-1 text-[12px] text-muted">
            Turning one on writes a line in the local log. Turning it off does not. These switches do not send a message.
          </p>
          <div className="mt-3 flex flex-col gap-2">
            {NOTIFICATION_OPTIONS.map((item) => (
              <NoticeSwitch
                key={item.kind}
                id={`notice-${item.kind}`}
                label={item.label}
                checked={settings.notifications[item.kind]}
                disabled={pending}
                onCheckedChange={(enabled) => void save({ action: "set-notification", kind: item.kind, enabled })}
              />
            ))}
          </div>
        </section>

        <section id="channels" className="scroll-mt-16 rounded-2xl bg-canvas p-4 shadow-sm" aria-labelledby="channels-title">
          <h2 id="channels-title" className="text-[15px] font-semibold text-ink">Communication channels</h2>
          <p className="mt-1 text-[12px] text-muted">
            Email, phone, Slack, Teams, and Telegram destinations for this console.{" "}
            <Link href="/help#settings" className="font-semibold text-primary hover:underline">Nothing is sent</Link>
          </p>
          <form onSubmit={(event) => void onAdd(event)} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
            <label className="flex flex-col gap-1 text-[12px] font-semibold text-muted">
              Type
              <select
                value={kind}
                onChange={(event) => {
                  const next = event.target.value;
                  if (next === "email" || next === "phone" || next === "slack" || next === "teams" || next === "telegram") setKind(next);
                }}
                className="h-9 rounded-lg bg-surface px-3 text-[13px] font-normal text-ink outline-none ring-primary-container focus:ring-1"
                aria-label="Channel type"
              >
                {CHANNEL_OPTIONS.map((item) => (
                  <option key={item.kind} value={item.kind}>{item.label}</option>
                ))}
              </select>
            </label>
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-[12px] font-semibold text-muted">
              Destination
              <input
                value={destination}
                onChange={(event) => setDestination(event.target.value)}
                placeholder={placeholder}
                autoComplete="off"
                maxLength={120}
                className="h-9 rounded-lg bg-surface px-3 text-[13px] font-normal text-ink outline-none ring-primary-container focus:ring-1"
                aria-label="Channel destination"
              />
            </label>
            <Button type="submit" disabled={pending || destination.trim().length === 0}>Add channel</Button>
          </form>

          {settings.channels.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-hairline px-4 py-8 text-center">
              <p className="text-[14px] font-semibold text-ink">No channels</p>
              <p className="mt-1 text-[12px] text-muted">Add an email, a phone number, or a handle. It stays on this console.</p>
            </div>
          ) : (
            <ul className="mt-4 flex flex-col gap-2">
              {settings.channels.map((channel) => (
                <ChannelRow
                  key={channel.id}
                  channel={channel}
                  pending={pending}
                  onToggle={(enabled) => void save({ action: "set-channel", id: channel.id, enabled })}
                  onTest={() => void save({ action: "send-test", id: channel.id })}
                  onRemove={() => void save({ action: "remove-channel", id: channel.id })}
                />
              ))}
            </ul>
          )}
        </section>

        <ExportSection />

        <section id="log" className="scroll-mt-16 rounded-2xl bg-canvas p-4 shadow-sm" aria-labelledby="log-title">
          <h2 id="log-title" className="text-[15px] font-semibold text-ink">Local log</h2>
          <p className="mt-1 text-[12px] text-muted">Lines stay in the console database. Nothing is delivered.</p>
          {settings.log.length === 0 ? (
            <p className="mt-3 text-[13px] text-muted">No local entries yet.</p>
          ) : (
            <ul className="mt-3 flex max-h-64 flex-col gap-2 overflow-y-auto">
              {settings.log.map((entry) => (
                <li key={entry.id} className="rounded-xl bg-surface px-3 py-2">
                  <time dateTime={entry.at} className="font-mono text-[11px] text-faint">{formatWhen(entry.at)}</time>
                  <p className="text-[13px] text-ink">{entry.message}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </ConsoleShell>
  );
}

function NoticeSwitch({
  id,
  label,
  checked,
  disabled,
  onCheckedChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  disabled: boolean;
  onCheckedChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-hairline bg-surface px-3 py-3">
      <label htmlFor={id} className="text-[13px] font-semibold text-ink">{label}</label>
      <Switch.Root
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
        aria-label={label}
        className="relative h-6 w-11 shrink-0 rounded-full bg-surface-raised outline-none focus-visible:ring-2 focus-visible:ring-primary data-[state=checked]:bg-primary-container disabled:opacity-50"
      >
        <Switch.Thumb className="block h-5 w-5 translate-x-0.5 rounded-full bg-canvas shadow-sm transition-transform data-[state=checked]:translate-x-5" />
      </Switch.Root>
    </div>
  );
}

function ChannelRow({
  channel,
  pending,
  onToggle,
  onTest,
  onRemove,
}: {
  channel: SettingsChannel;
  pending: boolean;
  onToggle: (enabled: boolean) => void;
  onTest: () => void;
  onRemove: () => void;
}) {
  const label = channelLabel(channel.kind);
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-hairline bg-surface px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <Icon name={CHANNEL_ICON[channel.kind]} className="text-[18px] text-primary" />
          <span className="text-[13px] font-semibold text-ink">{label}</span>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${channel.enabled ? "bg-success-tint text-success" : "bg-canvas text-muted"}`}>
            {channel.enabled ? "On" : "Off"}
          </span>
        </div>
        <p className="mt-1 truncate font-mono text-[12px] text-muted">{channel.destination}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Switch.Root
          checked={channel.enabled}
          disabled={pending}
          onCheckedChange={onToggle}
          aria-label={`${label} ${channel.destination}`}
          className="relative h-6 w-11 shrink-0 rounded-full bg-surface-raised outline-none focus-visible:ring-2 focus-visible:ring-primary data-[state=checked]:bg-primary-container disabled:opacity-50"
        >
          <Switch.Thumb className="block h-5 w-5 translate-x-0.5 rounded-full bg-canvas shadow-sm transition-transform data-[state=checked]:translate-x-5" />
        </Switch.Root>
        <Button type="button" className="h-8 px-3 text-[12px]" disabled={pending || !channel.enabled} onClick={onTest}>
          Send test
        </Button>
        <button type="button" onClick={onRemove} disabled={pending} className="h-8 rounded-full px-3 text-[12px] font-semibold text-muted hover:text-critical-ink disabled:opacity-50">
          Remove
        </button>
      </div>
    </li>
  );
}
