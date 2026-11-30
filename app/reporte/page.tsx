import { Flash, Panel, Stat, Tag } from "@/components/ui";
import { requireUser } from "@/lib/server/auth";
import { loadModel } from "@/lib/server/model";
import { buildReport } from "@/lib/server/report";

const ROLE_NAME = { admin: "Gerente", poo: "POO", maintenance: "Mantenimiento" } as const;

function when(iso: string): string {
  return iso.replace("T", " ").slice(0, 16);
}

export default async function ReportePage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const user = await requireUser(["poo", "maintenance"]);
  const { msg } = await searchParams;
  const report = buildReport(loadModel(), user);
  const openCount = report.problems.filter((p) => p.status === "Abierto").length;

  return (
    <div className="space-y-8">
      <Flash msg={msg} />

      <section className="rounded-banner bg-command p-8 text-on-command">
        <div className="eyebrow !text-on-command/70">Reporte · {report.scope}</div>
        <h1 className="mt-2 font-display text-headline-xl font-semibold">{report.title}</h1>
        <p className="mt-3 max-w-3xl text-ui text-on-command/80">{report.summary}</p>
        <div className="no-print mt-6 flex flex-wrap items-center gap-3">
          <a href="/api/reporte" className="btn bg-canvas text-ink hover:bg-surface-raised">
            Descargar (.md)
          </a>
          <span className="text-caption text-on-command/70">
            Generado {when(report.generatedAt)} UTC · {ROLE_NAME[user.role]}
          </span>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        <Stat label="Problemas abiertos" value={openCount} tone="critical" />
        <Stat label="Decisiones registradas" value={report.decisions.length} />
        <Stat label="Acciones de agentes" value={report.agentActions.length} tone="success" />
      </div>

      <Panel title="Problemas">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="border-b border-hairline text-caption text-muted">
                <th className="pb-3 pr-4 font-medium">Severidad</th>
                <th className="pb-3 pr-4 font-medium">Problema</th>
                <th className="pb-3 pr-4 font-medium">Agente</th>
                <th className="pb-3 pr-4 font-medium">Posible solución</th>
                <th className="pb-3 font-medium">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {report.problems.map((p) => (
                <tr key={p.title} className="align-top text-caption">
                  <td className="py-3 pr-4">{p.severity}</td>
                  <td className="py-3 pr-4 text-ui font-semibold text-ink">{p.title}</td>
                  <td className="py-3 pr-4">{p.agent}</td>
                  <td className="py-3 pr-4">{p.suggestion}</td>
                  <td className="py-3">{p.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Decisiones">
        <div className="space-y-4">
          {report.decisions.map((d) => (
            <div key={d.title} className="rounded-control border border-hairline p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-ui font-semibold text-ink">{d.title}</span>
                <Tag tone="primary">{d.autonomy}</Tag>
                <Tag>Aprueba: {d.approver}</Tag>
                <Tag>{d.status}</Tag>
              </div>
              <dl className="mt-4 grid gap-3 text-caption md:grid-cols-2">
                <div><dt className="text-muted">Recomendación del agente</dt><dd className="text-body">{d.recommended}</dd></div>
                <div><dt className="text-muted">Opción elegida</dt><dd className="text-body">{d.chosen}</dd></div>
                <div><dt className="text-muted">Decidido por</dt><dd className="text-body">{d.decidedBy} {d.decidedAt !== "—" ? `· ${when(d.decidedAt)}` : ""}</dd></div>
                <div><dt className="text-muted">Comentario</dt><dd className="text-body">{d.comment}</dd></div>
                {d.escalation !== "—" ? <div className="md:col-span-2"><dt className="text-muted">Escalamiento</dt><dd className="text-body">{d.escalation}</dd></div> : null}
              </dl>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Acciones de agentes">
        <ul className="divide-y divide-hairline">
          {report.agentActions.map((a) => (
            <li key={`${a.at}-${a.action}`} className="py-3 text-caption text-body">
              <span className="font-mono text-muted">{a.at}</span> <span className="font-semibold text-ink">{a.agent}:</span> {a.action}{" "}
              <span className="text-muted">({a.reversible ? "reversible" : "irreversible"})</span>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Bloqueos liberados y despachos autorizados">
        {report.releases.length === 0 ? <p className="text-ui text-muted">Ninguno todavía.</p> : null}
        <ul className="divide-y divide-hairline">
          {report.releases.map((r) => (
            <li key={`${r.what}-${r.at}`} className="py-3 text-caption text-body">
              <span className="font-semibold text-ink">{r.what}</span> · {r.by} · {when(r.at)}. Motivo: {r.reason}
            </li>
          ))}
        </ul>
      </Panel>

      {report.indicators.length > 0 ? (
        <Panel title="Indicadores de red">
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {report.indicators.map((i) => (
              <div key={i.label} className="panel-tint">
                <dt className="text-caption text-muted">{i.label}</dt>
                <dd className="mt-1 text-ui font-semibold text-ink">{i.value}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      ) : null}

      <Panel title="Bitácora">
        {report.activity.length === 0 ? <p className="text-ui text-muted">Sin acciones humanas registradas.</p> : null}
        <ol className="divide-y divide-hairline">
          {report.activity.map((a) => (
            <li key={`${a.at}-${a.action}`} className="py-3 text-caption text-body">
              <span className="font-mono text-muted">{when(a.at)}</span> · <span className="font-semibold text-ink">{a.actor}</span>: {a.action}{" "}
              <span className="text-muted">({a.target}). {a.detail}</span>
            </li>
          ))}
        </ol>
      </Panel>

      <p className="text-caption text-muted">Datos sintéticos del ejercicio. Los agentes solo recomiendan; las decisiones son humanas.</p>
    </div>
  );
}
