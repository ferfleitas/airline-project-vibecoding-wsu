import { NotificationList } from "@/components/notifications";
import { ProblemsTable } from "@/components/problems-table";
import { Flash, Panel, Stat, Tag } from "@/components/ui";
import { clearAircraft } from "../actions";
import a31 from "@/data/seed/a31.json";
import { CAPABILITY_BY_ID } from "@/lib/engine/capabilities";
import { requireUser } from "@/lib/server/auth";
import { loadModel, notificationsFor } from "@/lib/server/model";

function Bullets({ items }: { items: string[] }) {
  if (items.length === 0) return <p className="text-caption text-muted">—</p>;
  return (
    <ul className="list-disc space-y-1 pl-5 text-caption text-body">
      {items.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  );
}

export default async function MantenimientoPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const user = await requireUser(["maintenance"]);
  const { msg } = await searchParams;
  const model = loadModel();
  const back = "/mantenimiento";
  const cap = CAPABILITY_BY_ID.get("maintenance_agent");
  const notifications = notificationsFor(model, user);
  const issues = model.issues.filter((i) => i.visibleTo.includes("maintenance"));
  const blocked = model.aircraft.filter((a) => a.blocked);

  return (
    <div className="space-y-8">
      <Flash msg={msg} />

      <section className="rounded-banner bg-command p-8 text-on-command">
        <div className="eyebrow !text-on-command/70">Mantenimiento · operador</div>
        <h1 className="mt-2 font-display text-headline-xl font-semibold">Aviones y bloqueos de despacho</h1>
        <p className="mt-3 max-w-3xl text-ui text-on-command/80">
          Tu agente bloquea el despacho de los aviones con vencimiento dentro de la jornada. Solo tú o el gerente los liberan, después de inspeccionar.
        </p>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        <Stat label="Bloqueados" value={blocked.length} tone="critical" />
        <Stat label="En vigilancia (10/07)" value={model.aircraft.length - blocked.length} tone="caution" />
        <Stat label="Avisos sin leer" value={notifications.filter((n) => !n.read).length} />
      </div>

      <Panel id="mi-agente" title="Mi agente · Mantenimiento">
        {cap ? (
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <div className="eyebrow">Decide por sí solo</div>
              <div className="mt-2"><Bullets items={cap.decidesAlone} /></div>
            </div>
            <div>
              <div className="eyebrow">Solo una persona decide</div>
              <div className="mt-2"><Bullets items={cap.humanOnly} /></div>
              <div className="mt-4 eyebrow">No puede</div>
              <div className="mt-2"><Bullets items={cap.cannot} /></div>
            </div>
          </div>
        ) : null}
      </Panel>

      <Panel id="aviones" title="Aviones con vencimiento de mantenimiento">
        <div className="space-y-3">
          {model.aircraft.map((a) => (
            <div key={a.aircraftId} className="rounded-control border border-hairline p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-caption text-body">
                  <span className="text-ui font-semibold text-ink">{a.aircraftId}</span> · {a.type} · vence {a.deadline} · prioridad {a.recoveryPriority}
                </div>
                {a.blocked ? <Tag tone="critical">Despacho bloqueado</Tag> : a.cleared ? <Tag tone="success">Liberado por {a.cleared.by}</Tag> : <Tag tone="caution">Vigilancia 10/07</Tag>}
              </div>
              {a.cleared ? (
                <p className="mt-2 text-caption text-muted">
                  Inspección: {a.cleared.reason} · {a.cleared.at.replace("T", " ").slice(0, 16)}
                </p>
              ) : null}
              {a.blocked ? (
                <form action={clearAircraft} className="mt-4 flex flex-wrap items-center gap-2">
                  <input type="hidden" name="aircraftId" value={a.aircraftId} />
                  <input type="hidden" name="back" value={back} />
                  <input name="reason" required placeholder="Inspección realizada y resultado" className="field md:max-w-md" />
                  <button type="submit" className="btn-danger">
                    Liberar tras inspección
                  </button>
                </form>
              ) : null}
            </div>
          ))}
        </div>
      </Panel>

      <Panel id="a31" title="A31 · estado de mantenimiento">
        <dl className="grid gap-3 md:grid-cols-3">
          <div className="panel-tint">
            <dt className="text-caption text-muted">Vencimiento</dt>
            <dd className="mt-1 text-ui font-semibold text-ink">{a31.aircraftRow.maintenanceDeadline}</dd>
          </div>
          <div className="panel-tint">
            <dt className="text-caption text-muted">Estado</dt>
            <dd className="mt-1 text-ui font-semibold text-ink">{a31.aircraftRow.maintenanceStatus}</dd>
          </div>
          <div className="panel-tint">
            <dt className="text-caption text-muted">Lectura del agente</dt>
            <dd className="mt-1 text-caption text-body">No bloquea hoy. Si se desvía, el alterno debe poder dar servicio antes del vencimiento.</dd>
          </div>
        </dl>
      </Panel>

      <Panel id="avisos" title="Avisos">
        <NotificationList items={notifications} back={back} />
      </Panel>

      <Panel id="problemas" title="Problemas de mantenimiento">
        <ProblemsTable issues={issues} />
      </Panel>
    </div>
  );
}
