import { clearAircraft } from "@/app/actions/suggestions";
import type { Model } from "@/lib/server/model";
import { canClearAircraft, type Actor } from "@/lib/server/permissions";
import { Panel, Tag, when } from "./ui";

export function AircraftPanel({ model, user, back }: { model: Model; user: Actor; back: string }) {
  const allowed = canClearAircraft(user, model.permissions);
  const blocked = model.aircraft.filter((a) => a.blocked).length;
  return (
    <Panel id="aircraft" title={`Maintenance-critical aircraft · ${blocked} blocked`}>
      <div className="space-y-3">
        {model.aircraft.map((a) => (
          <div key={a.aircraftId} className="rounded-control border border-hairline p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-caption text-body">
                <span className="text-ui font-semibold text-ink">{a.aircraftId}</span> · {a.type} · deadline {a.deadline} · priority {a.recoveryPriority}
              </div>
              {a.blocked ? <Tag tone="critical">Departure blocked</Tag> : a.cleared ? <Tag tone="success">Cleared by {a.cleared.by}</Tag> : <Tag tone="caution">Watch</Tag>}
            </div>
            {a.cleared ? (
              <p className="mt-2 text-caption text-muted">
                Inspection: {a.cleared.reason} · {when(a.cleared.at)}
              </p>
            ) : null}
            {a.blocked ? <p className="mt-2 text-caption text-muted">{a.blockReason}</p> : null}
            {a.blocked && allowed ? (
              <form action={clearAircraft} className="mt-3 flex flex-wrap items-center gap-2">
                <input type="hidden" name="aircraftId" value={a.aircraftId} />
                <input type="hidden" name="back" value={back} />
                <input name="reason" required aria-label={`Inspection for ${a.aircraftId}`} placeholder="Inspection done and result" className="field md:max-w-md" />
                <button type="submit" className="btn-danger">
                  Clear after inspection
                </button>
              </form>
            ) : null}
          </div>
        ))}
      </div>
    </Panel>
  );
}
