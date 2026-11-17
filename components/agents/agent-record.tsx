import { AuthorityBadge } from "@/components/ui/autonomy-badge";
import type { AgentCatalogAction, AgentCatalogEntry, AgentCatalogInput, AgentCatalogLine } from "@/lib/agent-catalog";

function TextBlock({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</h3>
      <p className="mt-1 text-[13px] text-ink">{text}</p>
    </div>
  );
}

function ItemList({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</h3>
      <ul className="mt-1 list-disc space-y-1 pl-4 text-[13px] text-ink">
        {items.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}
      </ul>
    </div>
  );
}

function inputLine(input: AgentCatalogInput): string {
  return input.maxAgeMin === null ? input.source : `${input.source} · max age ${input.maxAgeMin} min`;
}

function actionLine(action: AgentCatalogAction): string {
  return action.autonomy ? `${action.name} · ${action.autonomy}` : action.name;
}

function PolicyLines({ lines }: { lines: AgentCatalogLine[] }) {
  if (lines.length === 0) return null;
  return (
    <div className="mt-2 flex flex-col gap-1">
      {lines.map((line) => (
        <p key={line.label} className="text-[13px] text-ink">
          <span className="font-mono text-[11px] uppercase tracking-wider text-muted">{line.label}. </span>
          {line.text}
        </p>
      ))}
    </div>
  );
}

function Channels({ entry }: { entry: AgentCatalogEntry }) {
  const hasChannels = entry.approvedChannels.length > 0
    || entry.recipients.length > 0
    || entry.policies.length > 0
    || entry.channelNotes.length > 0;
  if (!hasChannels) return null;
  return (
    <div>
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">Communication channels</h3>
      {entry.approvedChannels.length > 0 ? (
        <div className="mt-2">
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted">Approved human channels</p>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-[13px] text-ink">
            {entry.approvedChannels.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
      ) : null}
      {entry.recipients.length > 0 ? (
        <div className="mt-2">
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted">Recipients</p>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-[13px] text-ink">
            {entry.recipients.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
      ) : null}
      <PolicyLines lines={entry.policies} />
      <PolicyLines lines={entry.channelNotes} />
    </div>
  );
}

export function AgentRecord({ entry }: { entry: AgentCatalogEntry }) {
  const authorityDetail = entry.authorityText && entry.authorityText !== entry.authority ? entry.authorityText : "";
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-[19px] font-semibold text-ink">{entry.name}</h2>
          <p className="font-mono text-[12px] text-muted">{entry.fileId}</p>
          <p className="mt-1 text-[13px] text-ink">{entry.statusLabel}</p>
          {authorityDetail ? <p className="mt-1 font-mono text-[12px] text-muted">{authorityDetail}</p> : null}
        </div>
        {entry.authority ? <AuthorityBadge authority={entry.authority} /> : null}
      </div>
      {entry.humanOwner ? <TextBlock label="Human owner" text={entry.humanOwner} /> : null}
      {entry.objective ? <TextBlock label="Objective" text={entry.objective} /> : null}
      {entry.scope ? <TextBlock label="Scope" text={entry.scope} /> : null}
      <ItemList label="Triggers" items={entry.triggers} />
      <ItemList label="Inputs" items={entry.inputs.map(inputLine)} />
      <ItemList label="Tools" items={entry.tools} />
      <ItemList label="Actions" items={entry.actions.map(actionLine)} />
      <ItemList label="Hard rules" items={entry.hardRules} />
      <ItemList label="Forbidden" items={entry.forbidden} />
      {entry.regulatoryRuleIds.length > 0 ? (
        <div>
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">Regulatory rule ids</h3>
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {entry.regulatoryRuleIds.map((ruleId) => (
              <li key={ruleId} className="rounded-full bg-surface px-2 py-0.5 font-mono text-[11px] text-on-surface">{ruleId}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <Channels entry={entry} />
      <ItemList label="Additional rules" items={entry.additionalRules} />
      {entry.failureMode ? <TextBlock label="Failure mode" text={entry.failureMode} /> : null}
    </div>
  );
}
