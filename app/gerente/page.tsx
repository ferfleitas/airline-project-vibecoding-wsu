import { ConflictsTable } from "@/components/conflicts-table";
import { DecisionCard } from "@/components/decision-card";
import { NotificationList } from "@/components/notifications";
import { ProblemsTable } from "@/components/problems-table";
import { Flash, Panel, Stat, StatusBadge, Tag } from "@/components/ui";
import { requireUser } from "@/lib/server/auth";
import { loadModel, notificationsFor } from "@/lib/server/model";
import { resetScenario } from "../actions";

export default async function GerentePage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const user = await requireUser(["admin"]);
  const { msg } = await searchParams;
  const model = loadModel();
  const back = "/gerente";

  const gerenteDecisions = model.decisions.filter((d) => d.approverRole === "admin");
  const pooDecisions = model.decisions.filter((d) => d.approverRole === "poo");
  const pendingForGerente = gerenteDecisions.filter((d) => d.pending);
  const openIssues = model.issues.filter((i) => !i.resolved);
  const critical = openIssues.filter((i) => i.severity === "critica").length;
  const blockedAircraft = model.aircraft.filter((a) => a.blocked).length;
  const notCovered = model.scenario.indicators.find((i) => i.label === "Passengers not covered by later capacity")?.value ?? "—";
  const notifications = notificationsFor(model, user);

  return (
    <div className="space-y-8">
      <Flash msg={msg} />

      <section className="rounded-banner bg-command p-8 text-on-command">
        <div className="eyebrow !text-on-command/70">Panel del gerente · vista completa</div>
        <h1 className="mt-2 font-display text-headline-xl font-semibold">{model.scenario.title}</h1>
        <p className="mt-3 max-w-3xl text-ui text-on-command/80">{model.scenario.summary}</p>
      </section>

      <div className="grid gap-4 md:grid-cols-4">
        <Stat label="Problemas abiertos" value={openIssues.length} />
        <Stat label="Críticos abiertos" value={critical} tone="critical" />
        <Stat label="Tus decisiones pendientes" value={pendingForGerente.length} tone="caution" />
        <Stat label="Pasajeros sin cobertura (red)" value={notCovered} tone="critical" />
      </div>

      <Panel id="decisiones" title={`Decisiones que te tocan · ${pendingForGerente.length} pendientes`}>
        <div className="space-y-5">
          {gerenteDecisions.length === 0 ? <p className="text-ui text-muted">No hay decisiones para el gerente.</p> : null}
          {gerenteDecisions
            .slice()
            .sort((a, b) => Number(b.pending) - Number(a.pending))
            .map((d) => (
              <DecisionCard key={d.id} decision={d} user={user} back={back} />
            ))}
        </div>
      </Panel>

      <Panel id="poo-decisiones" title="Sugerencias del POO y sus agentes">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left">
            <thead>
              <tr className="border-b border-hairline text-caption text-muted">
                <th className="pb-3 pr-4 font-medium">Decisión</th>
                <th className="pb-3 pr-4 font-medium">Autonomía</th>
                <th className="pb-3 pr-4 font-medium">Recomendación</th>
                <th className="pb-3 pr-4 font-medium">Estado</th>
                <th className="pb-3 font-medium">Quién</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {pooDecisions.map((d) => (
                <tr key={d.id} className="align-top">
                  <td className="py-3 pr-4">
                    <a href={`#${d.id}`} className="text-ui font-semibold text-primary hover:text-primary-pressed">
                      {d.title}
                    </a>
                  </td>
                  <td className="py-3 pr-4">
                    <Tag tone="primary">{d.autonomy === "ai_recommends" ? "Recomienda · aprueba POO" : d.autonomy === "human_decides" ? "Decide el gerente" : "Ejecuta el agente"}</Tag>
                  </td>
                  <td className="py-3 pr-4 text-caption">{d.options.find((o) => o.id === d.recommendedOptionId)?.label ?? "Sin recomendación"}</td>
                  <td className="py-3 pr-4">
                    <StatusBadge status={d.status} />
                  </td>
                  <td className="py-3 text-caption text-muted">{d.decidedBy ?? (d.escalation ? `Escalada por ${d.escalation.by}` : "—")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel id="problemas" title="Todos los problemas">
        <ProblemsTable issues={model.issues} />
      </Panel>

      <Panel id="avisos" title="Avisos">
        <NotificationList items={notifications} back={back} limit={10} />
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel id="aviones" title={`Aviones con bloqueo · ${blockedAircraft}`}>
          <ul className="divide-y divide-hairline">
            {model.aircraft.map((a) => (
              <li key={a.aircraftId} className="flex flex-wrap items-center justify-between gap-2 py-3 text-caption">
                <span>
                  <span className="text-ui font-semibold text-ink">{a.aircraftId}</span> · {a.type} · vence {a.deadline} · {a.recoveryPriority}
                </span>
                {a.blocked ? <Tag tone="critical">Bloqueado</Tag> : a.cleared ? <Tag tone="success">Liberado por {a.cleared.by}</Tag> : <Tag tone="caution">Vigilancia</Tag>}
              </li>
            ))}
          </ul>
        </Panel>

        <Panel id="indicadores" title="Indicadores de red">
          <dl className="grid grid-cols-2 gap-3">
            {model.scenario.indicators.map((i) => (
              <div key={i.label} className="panel-tint">
                <dt className="text-caption text-muted">{i.label}</dt>
                <dd className="mt-1 text-ui font-semibold text-ink">{i.value}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>

      <Panel id="conflictos" title="A31 · datos en conflicto entre fuentes">
        <ConflictsTable conflicts={model.scenario.conflicts} />
      </Panel>

      <Panel title="Reporte y escenario">
        <div className="flex flex-wrap items-center gap-3">
          <a href="/reporte" className="btn-primary">
            Ver reporte
          </a>
          <a href="/api/reporte" className="btn-secondary">
            Descargar reporte (.md)
          </a>
          <form action={resetScenario} className="ml-auto">
            <input type="hidden" name="back" value={back} />
            <button type="submit" className="btn-danger">
              Reiniciar escenario
            </button>
          </form>
        </div>
        <p className="mt-4 text-caption text-muted">Reiniciar borra decisiones, liberaciones y avisos leídos. Usuarios y bitácora se conservan.</p>
      </Panel>
    </div>
  );
}
