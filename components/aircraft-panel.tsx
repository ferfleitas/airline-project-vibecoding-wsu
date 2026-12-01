import { clearAircraft } from "@/app/actions/suggestions";
import type { Model } from "@/lib/server/model";
import { recoveryLabel } from "@/lib/engine/alerts";
import { canClearAircraft, type Actor } from "@/lib/server/permissions";
import { Panel, Tag, when } from "./ui";

export function AircraftPanel({ model, user, back }: { model: Model; user: Actor; back: string }) {
  const allowed = canClearAircraft(user, model.permissions);
  const blocked = model.aircraft.filter((a) => a.blocked).length;
  return (
    <Panel id="aircraft" title={`Maintenance-critical aircraft · ${blocked} blocked`}>
      <div className="space-y-2">
        {model.aircraft.filter((a) => a.blocked || a.cleared).map((a) => (
          <div key={a.aircraftId} className="rounded-control border border-hairline p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-caption text-body">
                <span className="text-ui font-semibold text-ink">{a.aircraftId}</span> · {a.type} · deadline {a.deadline} · {recoveryLabel(a.recoveryPriority).toLowerCase()}
              </div>
              {a.blocked ? <Tag tone="critical">Next departure blocked</Tag> : a.cleared ? <Tag tone="success">Cleared by {a.cleared.by}</Tag> : null}
            </div>
            {a.cleared ? (
              <p className="mt-1 text-caption text-muted">
                Inspection: {a.cleared.reason} · {when(a.cleared.at)}
              </p>
            ) : null}
            {a.blocked && allowed ? (
              <form action={clearAircraft} className="mt-2 flex flex-wrap items-center gap-2">
                <input type="hidden" name="aircraftId" value={a.aircraftId} />
                <input type="hidden" name="back" value={back} />
                <input name="reason" required aria-label={`Inspection for ${a.aircraftId}`} placeholder="Inspection done and result" className="field h-9 flex-1 rounded-pill py-0 md:max-w-md" />
                <button type="submit" className="btn-secondary">
                  Clear after inspection
                </button>
              </form>
            ) : a.blocked ? (
              <p className="mt-1 text-caption text-muted">{a.blockReason}</p>
            ) : null}
          </div>
        ))}
      </div>
      {model.aircraft.some((a) => !a.blocked && !a.cleared) ? (
        <details className="mt-3">
          <summary className="cursor-pointer text-caption font-medium text-primary">Watch list ({model.aircraft.filter((a) => !a.blocked && !a.cleared).length})</summary>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {model.aircraft.filter((a) => !a.blocked && !a.cleared).map((a) => (
              <li key={a.aircraftId} className="flex items-center justify-between rounded-control bg-surface px-3 py-2 text-caption text-body">
                <span><span className="font-semibold text-ink">{a.aircraftId}</span> · {a.type} · {a.deadline}</span>
                <Tag tone="caution">Watch</Tag>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </Panel>
  );
}
