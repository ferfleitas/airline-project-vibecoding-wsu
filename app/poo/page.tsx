import { ConflictsTable } from "@/components/conflicts-table";
import { DecisionCard } from "@/components/decision-card";
import { NotificationList } from "@/components/notifications";
import { ProblemsTable } from "@/components/problems-table";
import { Flash, Panel, Stat, Tag } from "@/components/ui";
import { AGENT_LABEL, AGENT_OWNER_ROLE } from "@/lib/engine/agents";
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

export default async function PooPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const user = await requireUser(["poo"]);
  const { msg } = await searchParams;
  const model = loadModel();
  const back = "/poo";

  const myDecisions = model.decisions.filter((d) => d.approverRole === "poo" || d.visibleTo.includes("poo"));
  const pendingMine = model.decisions.filter((d) => d.pending && d.approverRole === "poo");
  const myIssues = model.issues.filter((i) => i.visibleTo.includes("poo"));
  const notifications = notificationsFor(model, user);
  const myAgents = Object.entries(AGENT_OWNER_ROLE)
    .filter(([id, role]) => role === "poo" && CAPABILITY_BY_ID.has(id))
    .map(([id]) => CAPABILITY_BY_ID.get(id)!);

  return (
    <div className="space-y-8">
      <Flash msg={msg} />

      <section className="rounded-banner bg-command p-8 text-on-command">
        <div className="eyebrow !text-on-command/70">Operaciones de vuelo · POO</div>
        <h1 className="mt-2 font-display text-headline-xl font-semibold">{model.scenario.title}</h1>
        <p className="mt-3 max-w-3xl text-ui text-on-command/80">
          Tu agente prepara las opciones. Apruebas las recomendaciones de tu área o las escalas al gerente. Las decisiones que requieren al gerente aparecen en modo lectura.
        </p>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        <Stat label="Problemas abiertos" value={myIssues.filter((i) => !i.resolved).length} tone="critical" />
        <Stat label="Tus decisiones pendientes" value={pendingMine.length} tone="caution" />
        <Stat label="Avisos sin leer" value={notifications.filter((n) => !n.read).length} />
      </div>

      <Panel id="mi-agente" title="Mis agentes · capacidades y alcance">
        <div className="grid gap-4 md:grid-cols-2">
          {myAgents.map((c) => (
            <div key={c.agentId} className="panel-tint">
              <div className="flex items-center justify-between gap-2">
                <span className="text-ui font-semibold text-ink">{AGENT_LABEL[c.agentId]}</span>
                <Tag tone="primary">{c.status}</Tag>
              </div>
              <div className="mt-4 eyebrow">Decide por sí solo</div>
              <div className="mt-2"><Bullets items={c.decidesAlone} /></div>
              <div className="mt-4 eyebrow">Recomienda · apruebas tú</div>
              <div className="mt-2"><Bullets items={c.recommends} /></div>
              <div className="mt-4 eyebrow">No puede</div>
              <div className="mt-2"><Bullets items={c.cannot} /></div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel id="sugerencias" title="Sugerencias de mis agentes y decisiones">
        <div className="space-y-5">
          {myDecisions
            .slice()
            .sort((a, b) => Number(b.pending) - Number(a.pending))
            .map((d) => (
              <DecisionCard key={d.id} decision={d} user={user} back={back} />
            ))}
        </div>
      </Panel>

      <Panel id="avisos" title="Avisos del problema">
        <NotificationList items={notifications} back={back} />
      </Panel>

      <Panel id="problemas" title="Problemas de operaciones">
        <ProblemsTable issues={myIssues} />
      </Panel>

      <Panel id="conflictos" title="A31 · datos en conflicto (verificar antes de ejecutar)">
        <ConflictsTable conflicts={model.scenario.conflicts} />
      </Panel>
    </div>
  );
}
