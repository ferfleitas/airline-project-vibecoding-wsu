import { decide, releaseBlock } from "@/app/actions/suggestions";
import { agentName, departmentName } from "@/lib/engine/catalog";
import { AUTONOMY_LABEL } from "@/lib/engine/settings";
import type { DecisionView, OptionView } from "@/lib/server/model";
import { canDecide, canEscalate, canReleaseBlock, type Actor, type PermissionMatrix } from "@/lib/server/permissions";
import { StatusBadge, Tag, VerdictBadge, when } from "./ui";

function OptionRow({ option, recommended, selectable }: { option: OptionView; recommended: boolean; selectable: boolean }) {
  const isRecommended = recommended && !option.effectiveBlocked;
  const tone = option.effectiveBlocked
    ? "border-critical/30 bg-critical-tint/40"
    : isRecommended
      ? "border-primary/40 bg-primary-tint/50"
      : "border-hairline bg-canvas";

  return (
    <div className={`rounded-control border p-4 ${tone}`}>
      <label className="flex items-start gap-3">
        {selectable ? (
          <input
            type="radio"
            name="optionId"
            value={option.id}
            disabled={option.effectiveBlocked}
            defaultChecked={isRecommended}
            className="mt-1 h-4 w-4 accent-primary"
          />
        ) : null}
        <span className="block min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-ui font-semibold text-ink">{option.label}</span>
            {isRecommended ? <Tag tone="primary">Recommended</Tag> : null}
            {option.effectiveBlocked ? <Tag tone="critical">Blocked</Tag> : null}
            {option.release ? <Tag>Block released by {option.release.by}</Tag> : null}
          </span>
          <span className="mt-1 block text-caption text-muted">{option.description}</span>
          <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-caption text-body">
            {option.flightMinutes !== null ? <span>Flight {option.flightMinutes} min</span> : null}
            {option.fuelMarginMin !== null ? <span>Fuel margin {option.fuelMarginMin} min</span> : null}
            <span>Cost: {option.cost}</span>
          </span>
          {option.effectiveBlocked && option.blockReason ? <span className="mt-2 block text-caption text-critical-ink">Block: {option.blockReason}</span> : null}
        </span>
      </label>
      <details className="mt-3">
        <summary className="cursor-pointer text-caption font-medium text-primary">Agent checks ({option.checks.length})</summary>
        <ul className="mt-3 space-y-3 border-l border-hairline pl-4">
          {option.checks.map((c) => (
            <li key={c.agentId}>
              <div className="flex items-center gap-2">
                <span className="text-ui font-semibold text-ink">{agentName(c.agentId)}</span>
                <VerdictBadge value={c.verdict} />
              </div>
              <p className="mt-1 text-caption text-muted">{c.note}</p>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

/** Why the confidence is what it is: the missing checks and known risks of the recommended option. */
function Gaps({ option, open }: { option: OptionView; open: boolean }) {
  const groups = [
    { title: "What we don't know", checks: option.checks.filter((c) => c.verdict === "unknown") },
    { title: "Known risks", checks: option.checks.filter((c) => c.verdict === "risk") },
  ].filter((g) => g.checks.length);
  if (groups.length === 0) return null;
  return (
    <details open={open} className="mt-4 rounded-control border border-hairline p-4">
      <summary className="cursor-pointer text-ui font-semibold text-ink">Check before relying on this recommendation</summary>
      {groups.map((g) => (
        <div key={g.title} className="mt-3">
          <div className="eyebrow">
            {g.title} ({g.checks.length})
          </div>
          <ul className="mt-2 space-y-1.5 text-caption text-body">
            {g.checks.map((c) => (
              <li key={c.agentId}>
                <span className="font-semibold text-ink">{agentName(c.agentId)}:</span> {c.note}
              </li>
            ))}
          </ul>
        </div>
      ))}
      <p className="mt-3 text-caption text-muted">Confidence starts at 0.85 and loses 0.10 for each unknown check and 0.05 for each risk and each stale source. It stays between 0.30 and 0.95.</p>
    </details>
  );
}

export function DecisionCard({ decision, user, permissions }: { decision: DecisionView; user: Actor; permissions: PermissionMatrix }) {
  const open = canDecide(user, permissions, decision);
  const escalatable = canEscalate(user, permissions, decision);
  const recommended = decision.options.find((o) => o.id === decision.recommendedOptionId) ?? null;
  const blocked = decision.options.filter((o) => o.effectiveBlocked);
  const back = `/suggestions/${decision.id}`;
  const record = decision.record;

  return (
    <article className="card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="h2">{decision.title}</h2>
          <p className="mt-1 text-caption text-muted">{decision.subject}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge value={decision.status} />
          <Tag tone="primary">{AUTONOMY_LABEL[decision.autonomy]}</Tag>
          <Tag>Decides: {decision.escalation ? "Administrator" : departmentName(decision.approver)}</Tag>
        </div>
      </div>

      <p className="mt-4 text-ui text-body">{decision.summary}</p>

      {decision.status === "needs_review" && record ? (
        <div className="mt-4 rounded-control bg-critical-tint px-4 py-3 text-caption text-critical-ink">
          {record.by} accepted “{record.optionLabel}” on {when(record.at)}, but the inputs have changed since. That approval no longer applies: review and decide again.
        </div>
      ) : null}
      {decision.escalation ? (
        <div className="mt-4 rounded-control bg-primary-tint px-4 py-3 text-caption text-primary-pressed">
          Escalated by {decision.escalation.by}: {decision.escalation.reason}
        </div>
      ) : null}
      {decision.escalationReason && decision.pending ? (
        <div className="mt-4 rounded-control bg-caution-tint px-4 py-3 text-caption text-caution-ink">{decision.escalationReason}</div>
      ) : null}

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div className="panel-tint">
          <div className="eyebrow">Recommendation from {agentName(decision.agentId)}</div>
          <div className="mt-2 text-ui font-semibold text-ink">{recommended ? recommended.label : "No recommendation"}</div>
          {recommended ? (
            <div className="mt-1 flex flex-wrap items-center gap-2 text-caption text-muted">
              Confidence {decision.confidence.toFixed(2)}
              {decision.lowConfidence ? <Tag tone="caution">Low: verify first</Tag> : null}
            </div>
          ) : null}
        </div>
        <div className="panel-tint">
          <div className="eyebrow">Possible solution</div>
          <div className="mt-2 text-caption text-body">{recommended ? recommended.description : "Choose an option after reading each agent's checks."}</div>
          {decision.deadline ? <div className={`mt-2 text-caption font-semibold ${decision.deadlinePassed ? "text-critical-ink" : "text-ink"}`}>{decision.deadline}</div> : null}
        </div>
      </div>

      {recommended && decision.pending ? <Gaps option={recommended} open={decision.lowConfidence} /> : null}

      {decision.assumptions.length ? (
        <details className="mt-4">
          <summary className="cursor-pointer text-caption font-medium text-primary">Assumptions and conflicting data</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-caption text-muted">
            {decision.assumptions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </details>
      ) : null}

      {record && !decision.pending ? (
        <div className="mt-5 rounded-control bg-success-tint px-4 py-3 text-caption text-success">
          {record.status === "rejected" ? "Rejected" : "Accepted"} by {record.by} · {when(record.at)}
          {record.optionLabel ? ` · ${record.optionLabel}` : ""}
          {record.comment ? ` · “${record.comment}”` : ""}
        </div>
      ) : null}

      {/* The option list is inside the form so the chosen radio button is submitted. */}
      <form key={`${decision.fingerprint}${decision.status}`} action={decide} className="mt-5 space-y-2.5">
        <input type="hidden" name="decisionId" value={decision.id} />
        <input type="hidden" name="fingerprint" value={decision.fingerprint} />
        <input type="hidden" name="back" value={back} />
        {decision.options.map((o) => (
          <OptionRow key={o.id} option={o} recommended={o.id === decision.recommendedOptionId} selectable={open} />
        ))}
        {open || escalatable ? (
          <div className="sticky bottom-4 z-10 space-y-3 rounded-card border border-hairline bg-canvas/90 p-4 backdrop-blur-xl">
            <p className="text-caption text-muted">{open ? "Choose an option above, then decide. Your choice is saved in the audit log." : "Only an administrator can decide this one now."}</p>
            <textarea name="comment" rows={1} maxLength={500} placeholder="Comment or reason (optional)" className="field" />
            <div className="flex flex-wrap gap-2">
              {open ? (
                <>
                  <button type="submit" name="mode" value="accept" className="btn-primary">
                    Accept the selected option
                  </button>
                  <button type="submit" name="mode" value="reject" className="btn-secondary">
                    Reject suggestion
                  </button>
                </>
              ) : null}
              {escalatable ? (
                <button type="submit" name="mode" value="escalate" className="btn-ghost">
                  Escalate to administrator
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <p className="pt-3 text-caption text-muted">{decision.pending ? "You can read this suggestion but not decide it." : "This suggestion is closed."}</p>
        )}
      </form>

      {canReleaseBlock(user) && decision.pending && blocked.length ? (
        <details className="mt-5 rounded-control border border-hairline p-4">
          <summary className="cursor-pointer text-ui font-semibold text-ink">Release a block (administrator only)</summary>
          <p className="mt-2 text-caption text-muted">Release a block only after a person has confirmed the data behind it. The reason is written to the audit log.</p>
          <div className="mt-4 space-y-3">
            {blocked.map((o) => (
              <form key={o.id} action={releaseBlock} className="space-y-2.5 rounded-control bg-surface p-4">
                <input type="hidden" name="decisionId" value={decision.id} />
                <input type="hidden" name="optionId" value={o.id} />
                <input type="hidden" name="back" value={back} />
                <div className="text-ui font-semibold text-ink">{o.label}</div>
                <p className="text-caption text-critical-ink">{o.blockReason}</p>
                <input name="reason" required placeholder="Reason: confirmed data and who confirmed it" className="field" />
                <button type="submit" className="btn-danger">
                  Release block
                </button>
              </form>
            ))}
          </div>
        </details>
      ) : null}
    </article>
  );
}
