import { releaseBlock } from "@/app/actions/suggestions";
import { compareOptions, shortLabel } from "@/lib/comparison";
import { agentName, departmentName } from "@/lib/engine/catalog";
import { AUTONOMY_LABEL } from "@/lib/engine/settings";
import type { ConflictRow } from "@/lib/engine/types";
import type { DecisionView, Model, OptionView } from "@/lib/server/model";
import { canDecide, canEscalate, canReleaseBlock, type Actor } from "@/lib/server/permissions";
import { ConflictsTable } from "./conflicts-table";
import { Countdown } from "./countdown";
import { DecisionWorkspace } from "./decision-workspace";
import { FuelChart } from "./fuel-chart";
import { Icon, type IconName } from "./icons";
import { StatusBadge, Tag, VerdictBadge, when } from "./ui";

const BANNER = {
  critical: "bg-critical-tint text-critical-ink",
  caution: "bg-caution-tint text-caution-ink",
  primary: "bg-primary-tint text-primary-pressed",
  success: "bg-success-tint text-success",
} as const;

function Banner({ tone, icon, children }: { tone: keyof typeof BANNER; icon: IconName; children: React.ReactNode }) {
  return (
    <div role={tone === "critical" ? "alert" : "status"} className={`flex items-start gap-2.5 rounded-control px-4 py-3 text-ui ${BANNER[tone]}`}>
      <Icon name={icon} className="mt-0.5 h-4 w-4" />
      <span>{children}</span>
    </div>
  );
}

function Recommendation({ decision, option, threshold }: { decision: DecisionView; option: OptionView; threshold: number }) {
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  return (
    <section className="card" aria-labelledby="rec-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="rec-heading" className="eyebrow">
          {agentName(decision.agentId)} agent
        </h2>
        <Tag tone={decision.lowConfidence ? "caution" : "primary"} icon={decision.lowConfidence ? "alert" : "check"}>
          {decision.lowConfidence ? "Recommended, low confidence" : "Recommended"}
        </Tag>
      </div>
      <p className="mt-3 font-display text-headline-lg text-ink">{option.label}</p>
      <p className="mt-1 text-ui text-muted">{option.description}</p>

      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 text-ui">
        <span className="font-semibold text-ink">Confidence {decision.confidence.toFixed(2)}</span>
        <span className={decision.lowConfidence ? "font-medium text-caution-ink" : "text-muted"}>
          {decision.lowConfidence ? "Below" : "Meets"} the {threshold.toFixed(2)} threshold
        </span>
      </div>
      <div className="relative mt-2 h-2 rounded-pill bg-surface-raised" aria-hidden="true">
        <div className={`h-full rounded-pill ${decision.lowConfidence ? "bg-caution-ink" : "bg-primary"}`} style={{ width: pct(decision.confidence) }} />
        <div className="absolute -top-1 h-4 w-0.5 bg-ink" style={{ left: pct(threshold) }} />
      </div>
      <details className="mt-3">
        <summary className="cursor-pointer text-caption font-medium text-primary">How is this calculated?</summary>
        <p className="mt-1 text-caption text-muted">It starts at 0.85 and loses 0.10 for each unknown check and 0.05 for each risk and each stale source. It stays between 0.30 and 0.95.</p>
      </details>
    </section>
  );
}

/** What is missing or worrying about the recommended option. */
function Gaps({ option }: { option: OptionView }) {
  const unknown = option.checks.filter((c) => c.verdict === "unknown");
  const risks = option.checks.filter((c) => c.verdict === "risk");
  const list = (checks: typeof unknown) => (
    <ul className="mt-2 space-y-2">
      {checks.map((c) => (
        <li key={c.agentId} className="text-caption text-body">
          <span className="font-semibold text-ink">{agentName(c.agentId)}:</span> {c.note}
        </li>
      ))}
    </ul>
  );
  return (
    <section className={`card ${unknown.length ? "border-dashed !border-muted/60" : ""}`} aria-labelledby="gaps-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="gaps-heading" className="h2">
          What we don&apos;t know
        </h2>
        {unknown.length ? <VerdictBadge value="unknown" /> : null}
      </div>
      {unknown.length ? (
        <>
          <p className="mt-1 text-caption text-muted">
            {unknown.length} of {option.checks.length} checks are unknown. Unknown is not OK.
          </p>
          {list(unknown)}
        </>
      ) : (
        <p className="mt-2 text-caption text-muted">No unknown checks on this option.</p>
      )}
      {risks.length ? (
        <>
          <h3 className="eyebrow mt-4">Risks to weigh</h3>
          {list(risks)}
        </>
      ) : null}
    </section>
  );
}

function Blocked({ decision, user, open }: { decision: DecisionView; user: Actor; open: boolean }) {
  const blocked = decision.options.filter((o) => o.effectiveBlocked);
  if (blocked.length === 0) return null;
  const release = canReleaseBlock(user) && decision.pending;
  return (
    <details open={open} className="card p-0">
      <summary className="flex cursor-pointer flex-wrap items-center gap-2 px-5 py-4">
        <Icon name="blocked" className="h-4 w-4 text-critical-ink" />
        <span className="text-title text-ink">Blocked options ({blocked.length})</span>
        <span className="text-caption text-muted">{blocked.map(shortLabel).join(", ")}</span>
      </summary>
      <ul className="divide-y divide-hairline px-5 pb-3">
        {blocked.map((o) => (
          <li key={o.id} className="space-y-2 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-ui font-semibold text-ink">{o.label}</span>
              {o.fuelMarginMin !== null ? <span className="text-caption text-muted">Fuel margin {o.fuelMarginMin} min</span> : null}
            </div>
            <p className="text-caption text-critical-ink">{o.blockReason}</p>
            <details>
              <summary className="cursor-pointer text-caption font-medium text-primary">Agent checks ({o.checks.length})</summary>
              <ul className="mt-2 space-y-2">
                {o.checks.map((c) => (
                  <li key={c.agentId} className="flex flex-wrap items-center gap-2 text-caption text-body">
                    <VerdictBadge value={c.verdict} />
                    <span className="font-semibold text-ink">{agentName(c.agentId)}:</span> {c.note}
                  </li>
                ))}
              </ul>
            </details>
            {release ? (
              <details>
                <summary className="cursor-pointer text-caption font-medium text-primary">Release block (administrator only)</summary>
                <form action={releaseBlock} className="mt-2 flex flex-wrap items-center gap-2">
                  <input type="hidden" name="decisionId" value={decision.id} />
                  <input type="hidden" name="optionId" value={o.id} />
                  <input type="hidden" name="back" value={`/suggestions/${decision.id}`} />
                  <input name="reason" required aria-label={`Reason for releasing the block on ${o.label}`} placeholder="Reason: confirmed data and who confirmed it" className="field min-w-52 flex-1" />
                  <button type="submit" className="btn-quiet-danger">
                    Release block on {shortLabel(o)}
                  </button>
                </form>
                <p className="mt-1 text-caption text-muted">The reason is saved in the audit log.</p>
              </details>
            ) : null}
          </li>
        ))}
      </ul>
    </details>
  );
}

export function DecisionCard({ decision, user, model, conflicts }: { decision: DecisionView; user: Actor; model: Model; conflicts: ConflictRow[] }) {
  const decides = canDecide(user, model.permissions, decision);
  const escalates = canEscalate(user, model.permissions, decision);
  const recommended = decision.options.find((o) => o.id === decision.recommendedOptionId && !o.effectiveBlocked) ?? null;
  const comparison = compareOptions(decision, agentName);
  const record = decision.record;
  const threshold = model.settings.params.confidenceThreshold;
  const unwell = [...new Set(decision.options.flatMap((o) => o.checks.map((c) => c.agentId)))].filter((id) => model.states[id].status !== "online");
  // The confidence meter already says why when the only issue is a low score.
  const showReason = decision.pending && decision.escalationReason && !(recommended && decision.escalationReason.startsWith("Confidence "));

  return (
    <article className="space-y-4">
      <header>
        <h1 className="h1">{decision.title}</h1>
        <p className="mt-1 text-ui text-muted">{decision.subject}</p>
        <p className="mt-2 max-w-3xl text-ui text-body">{decision.summary}</p>
      </header>

      <dl className="card flex flex-wrap gap-x-10 gap-y-3">
        {decision.deadlineMinutes !== null ? (
          <div>
            <dt className="eyebrow">Time to decide</dt>
            <dd>
              <Countdown startedAt={model.startedAt} minutes={decision.deadlineMinutes} closed={!decision.pending} />
            </dd>
          </div>
        ) : null}
        <div>
          <dt className="eyebrow">Who decides</dt>
          <dd className="mt-1 text-ui font-semibold text-ink">{decision.escalation ? "Administrator" : departmentName(decision.approver)}</dd>
          <dd className="text-caption text-muted">{AUTONOMY_LABEL[decision.autonomy]}</dd>
        </div>
        <div>
          <dt className="eyebrow">Status</dt>
          <dd className="mt-1">
            <StatusBadge value={decision.status} />
          </dd>
        </div>
        {decision.deadline && decision.pending && !decision.deadlinePassed ? (
          <div className="min-w-0 max-w-sm">
            <dt className="eyebrow">Deadline</dt>
            <dd className="mt-1 text-caption text-body">{decision.deadline}</dd>
          </div>
        ) : null}
      </dl>

      {decision.deadlinePassed ? (
        <Banner tone="critical" icon="clock">
          {decision.deadline}
        </Banner>
      ) : null}
      {decision.status === "needs_review" && record ? (
        <Banner tone="critical" icon="history">
          {record.by} accepted “{record.optionLabel}” on {when(record.at)}, but the inputs have changed since. That approval no longer applies: review and decide again.
        </Banner>
      ) : null}
      {decision.escalation ? (
        <Banner tone="primary" icon="arrowUp">
          Escalated by {decision.escalation.by}: {decision.escalation.reason}
        </Banner>
      ) : null}
      {unwell.length && decision.pending ? (
        <Banner tone="caution" icon="alert">
          {unwell.map((id) => `${agentName(id)} agent is ${model.states[id].status}`).join("; ")}. Its checks may show Unknown and options may be blocked.
        </Banner>
      ) : null}
      {showReason ? (
        <Banner tone="caution" icon="info">
          {decision.escalationReason}
        </Banner>
      ) : null}
      {record && !decision.pending ? (
        <Banner tone="success" icon="check">
          {record.status === "rejected" ? "Rejected" : "Accepted"} by {record.by} · {when(record.at)}
          {record.optionLabel ? ` · ${record.optionLabel}` : ""}
          {record.comment ? ` · “${record.comment}”` : ""}
        </Banner>
      ) : null}

      {recommended && decision.pending ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Recommendation decision={decision} option={recommended} threshold={threshold} />
          <Gaps option={recommended} />
        </div>
      ) : null}
      {!recommended && decision.pending ? (
        <p className="card text-ui text-body">
          <span className="font-semibold text-ink">No recommendation.</span> A person compares the options and chooses.
        </p>
      ) : null}

      <DecisionWorkspace
        key={`${decision.fingerprint}${decision.status}`}
        decisionId={decision.id}
        fingerprint={decision.fingerprint}
        comparison={comparison}
        recommendedId={recommended?.id ?? null}
        lowConfidence={decision.lowConfidence}
        confidence={decision.confidence}
        threshold={threshold}
        canDecide={decides}
        canEscalate={escalates}
        readOnlyNote={decision.pending ? "You can read this suggestion but not decide it." : "This suggestion is closed."}
      />

      <Blocked decision={decision} user={user} open={comparison.columns.length === 0} />
      <FuelChart options={decision.options} />

      {conflicts.length ? (
        <details className="card p-0">
          <summary className="flex cursor-pointer flex-wrap items-center gap-2 px-5 py-4">
            <span className="text-title text-ink">Sources disagree ({conflicts.length})</span>
            <span className="text-caption text-muted">{conflicts.map((c) => c.topic).join(", ")}</span>
          </summary>
          <div className="px-5 pb-4">
            <p className="mb-3 text-caption text-muted">Every reading is shown. Nobody has said which one is right.</p>
            <ConflictsTable conflicts={conflicts} />
          </div>
        </details>
      ) : null}
      {decision.assumptions.length ? (
        <details className="card p-0">
          <summary className="cursor-pointer px-5 py-4 text-title text-ink">Assumptions ({decision.assumptions.length})</summary>
          <ul className="list-disc space-y-1 px-10 pb-4 text-caption text-body">
            {decision.assumptions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </details>
      ) : null}
    </article>
  );
}
