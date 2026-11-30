import { Panel, Tag } from "@/components/ui";
import { AGENT_LABEL, AGENT_OWNER_ROLE, specAgent } from "@/lib/engine/agents";
import { CAPABILITIES, DEFERRED_AGENTS } from "@/lib/engine/capabilities";
import { requireUser } from "@/lib/server/auth";

const ROLE_NAME = { admin: "Gerente", poo: "POO", maintenance: "Mantenimiento" } as const;

function List({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <div className="eyebrow">{title}</div>
      {items.length ? (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-caption text-body">
          {items.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-caption text-muted">—</p>
      )}
    </div>
  );
}

export default async function AgentesPage() {
  await requireUser(["poo"]);

  const tiers = [
    { title: "Ejecuta", code: "ai_executes", tone: "success" as const, text: "Acción reversible, de bajo riesgo, con bitácora. Puede detenerse con el freno de emergencia." },
    { title: "Recomienda", code: "ai_recommends", tone: "primary" as const, text: "El agente propone; el POO aprueba, rechaza o escala al gerente." },
    { title: "Decide una persona", code: "human_decides", tone: "critical" as const, text: "El agente prepara opciones. Seguridad, legal, irreversible o de alto impacto: decide el gerente." },
  ];

  return (
    <div className="space-y-8">
      <section className="rounded-banner bg-command p-8 text-on-command">
        <div className="eyebrow !text-on-command/70">Catálogo de agentes</div>
        <h1 className="mt-2 font-display text-headline-xl font-semibold">Capacidades de decisión</h1>
        <p className="mt-3 max-w-3xl text-ui text-on-command/80">
          Fuente: disruption_agent_system_v2.json. Cada autonomía se traduce en un derecho concreto: qué hace el agente solo, qué recomienda, qué solo decide una persona y quién aprueba.
        </p>
      </section>

      <Panel title="Niveles de autonomía">
        <div className="grid gap-4 md:grid-cols-3">
          {tiers.map((t) => (
            <div key={t.code} className="panel-tint">
              <Tag tone={t.tone}>{t.title}</Tag>
              <div className="mt-2 text-caption text-muted">{t.code}</div>
              <p className="mt-2 text-caption text-body">{t.text}</p>
            </div>
          ))}
        </div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        {CAPABILITIES.map((c) => {
          const spec = specAgent(c.agentId);
          return (
            <article key={c.agentId} className="card">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="h2">{AGENT_LABEL[c.agentId] ?? spec?.name}</h2>
                <div className="flex flex-wrap gap-2">
                  <Tag tone={c.status === "implementado" ? "success" : "neutral"}>{c.status === "implementado" ? "Implementado" : "Especificado"}</Tag>
                  <Tag tone="primary">Aprueba: {ROLE_NAME[c.approver]}</Tag>
                </div>
              </div>
              <p className="mt-1 text-caption text-muted">Dueño humano en el JSON: {spec?.human_owner ?? "—"}</p>

              <div className="mt-5 grid gap-5 md:grid-cols-2">
                <List title="Decide por sí solo" items={c.decidesAlone} />
                <List title="Recomienda · aprueba el POO" items={c.recommends} />
                <List title="Solo decide una persona" items={c.humanOnly} />
                <List title="Bloquea" items={c.blocks} />
                <List title="No puede" items={c.cannot} />
                <List title="Datos que usa" items={c.inputs} />
              </div>

              {c.improvement ? (
                <div className="panel-tint mt-5 text-caption text-body">
                  <span className="font-semibold text-ink">Mejora frente al JSON. </span>
                  {c.improvement}
                </div>
              ) : null}
            </article>
          );
        })}
      </div>

      <Panel title="Especificados, no construidos en este prototipo">
        <ul className="divide-y divide-hairline">
          {DEFERRED_AGENTS.map((d) => (
            <li key={d.agentId} className="flex flex-wrap items-center gap-3 py-3">
              <Tag>{specAgent(d.agentId)?.name ?? d.agentId}</Tag>
              <span className="text-caption text-body">{d.role}</span>
              <span className="text-caption text-muted">Aprueba: {ROLE_NAME[AGENT_OWNER_ROLE[d.agentId] ?? "admin"]}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
