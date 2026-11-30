import { agentLabel } from "@/lib/engine/agents";
import type { Autonomy } from "@/lib/engine/types";
import { canDecide, canEscalate, canRelease, type DecisionView, type OptionView } from "@/lib/server/model";
import type { User } from "@/lib/server/store";
import { decide, releaseBlock } from "@/app/actions";
import { StatusBadge, Tag, VerdictBadge } from "./ui";

const AUTONOMY: Record<Autonomy, string> = {
  human_decides: "Decide el gerente",
  ai_recommends: "Recomienda el agente · aprueba POO",
  ai_executes: "Ejecuta el agente",
};

function Checks({ option }: { option: OptionView }) {
  return (
    <details className="group mt-3">
      <summary className="cursor-pointer text-caption font-medium text-primary hover:text-primary-pressed">Verificación por agente</summary>
      <ul className="mt-3 space-y-3 border-l border-hairline pl-4">
        {option.checks.map((c) => (
          <li key={c.agentId}>
            <div className="flex items-center gap-2">
              <span className="text-ui font-semibold text-ink">{agentLabel(c.agentId)}</span>
              <VerdictBadge verdict={c.verdict} />
            </div>
            <p className="mt-1 text-caption text-muted">{c.note}</p>
          </li>
        ))}
      </ul>
    </details>
  );
}

function OptionRow({ option, recommended, selectable }: { option: OptionView; recommended: boolean; selectable: boolean }) {
  const isRecommended = recommended && !option.effectiveBlocked;
  const base = "block rounded-control border p-4 transition-colors";
  const tone = option.effectiveBlocked
    ? "border-critical/30 bg-critical-tint/40"
    : isRecommended
      ? "border-primary/40 bg-primary-tint/50"
      : "border-hairline bg-canvas hover:bg-surface";

  return (
    <label className={`${base} ${tone}`}>
      <div className="flex items-start gap-3">
        {selectable ? (
          <input
            type="radio"
            name="optionId"
            value={option.id}
            disabled={option.effectiveBlocked}
            defaultChecked={isRecommended}
            className="mt-1 h-4 w-4 accent-primary disabled:accent-faint"
          />
        ) : null}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-ui font-semibold text-ink">{option.label}</span>
            {isRecommended ? <Tag tone="primary">Recomendada</Tag> : null}
            {option.effectiveBlocked ? <Tag tone="critical">Bloqueada</Tag> : null}
            {option.release ? <Tag>Bloqueo liberado por {option.release.by}</Tag> : null}
          </div>
          <p className="mt-1 text-caption text-muted">{option.description}</p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-caption text-body">
            {option.flightMinutes !== null ? <span>Vuelo {option.flightMinutes} min</span> : null}
            {option.fuelMarginMin !== null ? <span>Margen de combustible {option.fuelMarginMin} min</span> : null}
            <span>Costo: {option.cost}</span>
          </div>
          {option.effectiveBlocked && option.blockReason ? <p className="mt-2 text-caption text-critical-ink">Bloqueo: {option.blockReason}</p> : null}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {option.checks.map((c) => (
              <span key={c.agentId} className="inline-flex items-center gap-1 text-caption text-muted">
                {agentLabel(c.agentId)} <VerdictBadge verdict={c.verdict} />
              </span>
            ))}
          </div>
          <Checks option={option} />
        </div>
      </div>
    </label>
  );
}

function ReleaseForms({ decision, back }: { decision: DecisionView; back: string }) {
  const blocked = decision.options.filter((o) => o.effectiveBlocked);
  if (blocked.length === 0) return null;
  return (
    <details className="group mt-5 rounded-control border border-hairline p-4">
      <summary className="cursor-pointer text-ui font-semibold text-ink">Liberar un bloqueo (solo gerente)</summary>
      <p className="mt-2 text-caption text-muted">
        Un bloqueo solo lo libera una persona con motivo escrito. Úsalo cuando el dato que lo causa esté confirmado, por ejemplo el combustible real.
      </p>
      <div className="mt-4 space-y-3">
        {blocked.map((o) => (
          <form key={o.id} action={releaseBlock} className="space-y-2.5 rounded-control bg-surface p-4">
            <input type="hidden" name="decisionId" value={decision.id} />
            <input type="hidden" name="optionId" value={o.id} />
            <input type="hidden" name="back" value={back} />
            <div className="text-ui font-semibold text-ink">{o.label}</div>
            <p className="text-caption text-critical-ink">{o.blockReason}</p>
            <input name="reason" required placeholder="Motivo: dato confirmado y responsable" className="field" />
            <button type="submit" className="btn-danger">
              Liberar bloqueo
            </button>
          </form>
        ))}
      </div>
    </details>
  );
}

export function DecisionCard({ decision, user, back }: { decision: DecisionView; user: User; back: string }) {
  const open = canDecide(user, decision);
  const escalatable = canEscalate(user, decision);
  const recommendedOption = decision.options.find((o) => o.id === decision.recommendedOptionId) ?? null;
  const unknownAgents = [
    ...new Set((recommendedOption?.checks ?? []).filter((c) => c.verdict === "DESCONOCIDO").map((c) => agentLabel(c.agentId))),
  ];
  const chosen = decision.options.find((o) => o.id === decision.chosenOptionId);

  return (
    <article id={decision.id} className="card scroll-mt-24 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="h2">{decision.title}</h3>
          <p className="mt-1 text-caption text-muted">{decision.subject}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge status={decision.status} />
          <Tag tone="primary">{AUTONOMY[decision.autonomy]}</Tag>
        </div>
      </div>

      <p className="mt-4 text-ui text-body">{decision.summary}</p>

      {decision.escalation ? (
        <div className="mt-4 rounded-control bg-primary-tint px-4 py-3 text-caption text-primary-pressed">
          Escalada por {decision.escalation.by}: {decision.escalation.reason}
        </div>
      ) : null}
      {decision.escalationReason && !decision.escalation ? (
        <div className="mt-4 rounded-control bg-caution-tint px-4 py-3 text-caption text-caution-ink">Escalamiento del orquestador: {decision.escalationReason}</div>
      ) : null}

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div className="panel-tint">
          <div className="eyebrow">Recomendación del agente</div>
          <div className="mt-2 text-ui font-semibold text-ink">{recommendedOption ? recommendedOption.label : "Sin recomendación: decisión humana"}</div>
          <div className="mt-1 text-caption text-muted">
            Confianza {decision.confidence.toFixed(2)}
            {unknownAgents.length ? ` · sin dato de ${unknownAgents.join(", ")}` : ""}
          </div>
        </div>
        <div className="panel-tint">
          <div className="eyebrow">Posible solución</div>
          <div className="mt-2 text-caption text-body">{recommendedOption ? recommendedOption.description : "Elige una opción con la verificación de cada agente."}</div>
          {decision.deadline ? <div className="mt-2 text-caption font-semibold text-ink">{decision.deadline}</div> : null}
        </div>
      </div>

      {decision.assumptions.length ? (
        <details className="group mt-4">
          <summary className="cursor-pointer text-caption font-medium text-primary hover:text-primary-pressed">Supuestos y datos en conflicto</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-caption text-muted">
            {decision.assumptions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </details>
      ) : null}

      {decision.decidedBy ? (
        <div className="mt-5 rounded-control bg-success-tint px-4 py-3 text-caption text-success">
          {decision.status === "rechazada" ? "Rechazada" : "Decidida"} por {decision.decidedBy} · {decision.decidedAt?.replace("T", " ").slice(0, 16)}
          {chosen ? ` · ${chosen.label}` : ""}
          {decision.comment ? ` · "${decision.comment}"` : ""}
        </div>
      ) : null}

      <div className="mt-5 space-y-2.5">
        {decision.options.map((o) => (
          <OptionRow key={o.id} option={o} recommended={o.id === decision.recommendedOptionId} selectable={open} />
        ))}
      </div>

      {open ? (
        <form action={decide} className="mt-5 space-y-3">
          <input type="hidden" name="decisionId" value={decision.id} />
          <input type="hidden" name="back" value={back} />
          <textarea name="comment" rows={2} maxLength={500} placeholder="Comentario o motivo (queda en la bitácora)" className="field" />
          <div className="flex flex-wrap gap-2">
            <button type="submit" name="mode" value="approve" className="btn-action">
              Aprobar opción elegida
            </button>
            <button type="submit" name="mode" value="reject" className="btn-secondary">
              Rechazar decisión
            </button>
          </div>
        </form>
      ) : (
        <p className="mt-5 text-caption text-muted">
          {decision.pending ? `La aprueba ${decision.approverRole === "admin" ? "el gerente" : "el POO"}. Tu rol solo la consulta.` : "Decisión cerrada."}
        </p>
      )}

      {escalatable ? (
        <form action={decide} className="mt-4 space-y-2.5 rounded-control border border-hairline p-4">
          <input type="hidden" name="decisionId" value={decision.id} />
          <input type="hidden" name="back" value={back} />
          <div className="text-ui font-semibold text-ink">¿Pasa al gerente?</div>
          <input name="comment" maxLength={500} placeholder="Motivo del escalamiento" className="field" />
          <button type="submit" name="mode" value="escalate" className="btn-secondary">
            Escalar al gerente
          </button>
        </form>
      ) : null}

      {canRelease(user) && decision.pending ? <ReleaseForms decision={decision} back={back} /> : null}
    </article>
  );
}
