import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { restoreAgent, saveApp, saveBehavior, saveParams, savePower, testApp } from "@/app/actions/settings";
import { AgentStatusBadge, AppStatusBadge, Check, Field, Flash, Hero, Panel, Tag, type PageQuery } from "@/components/ui";
import { departmentName, findAgent } from "@/lib/engine/catalog";
import { AUTONOMY_LABEL, LOCKED_RULES, PARAM_DEFS, allowedAutonomy, type Provenance } from "@/lib/engine/settings";
import { appStatus } from "@/lib/engine/status";
import { homeFor, requireUser } from "@/lib/server/auth";
import { loadModel } from "@/lib/server/model";
import { canConfigureAgent, isAdmin } from "@/lib/server/permissions";

const PROVENANCE: Record<Provenance, string> = { source: "From source files", assumption: "Assumption", policy: "Backoffice policy" };

function List({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <div className="eyebrow">{title}</div>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-caption text-body">
        {items.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
    </div>
  );
}

export default async function AgentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: PageQuery }) {
  const user = await requireUser();
  const { id } = await params;
  const agent = findAgent(id);
  if (!agent) notFound();
  const model = loadModel();
  if (!canConfigureAgent(user, model.permissions, agent.id)) redirect(homeFor(user));
  const query = await searchParams;
  const admin = isAdmin(user);
  const config = model.settings.agents[agent.id];
  const state = model.states[agent.id];
  const defs = PARAM_DEFS.filter((d) => d.agentId === agent.id);
  const back = `/admin/agents/${agent.id}`;

  // Forms are keyed on their values so they refresh after a save or restore.
  const hidden = (
    <>
      <input type="hidden" name="agentId" value={agent.id} />
      <input type="hidden" name="back" value={back} />
    </>
  );

  return (
    <>
      {admin ? (
        <Link href="/admin/agents" className="text-ui font-medium text-primary hover:text-primary-pressed">
          ← All agents
        </Link>
      ) : null}
      <Flash query={query} />
      <Hero eyebrow={`${departmentName(agent.departmentId)} · agent settings`} title={agent.name} description={agent.objective}>
        <AgentStatusBadge value={state.status} />
        <span className="text-caption text-on-command/80">{state.reasons.join(" ")}</span>
      </Hero>

      <Panel title="Power">
        <form key={`${config.enabled}${config.outage}`} action={savePower} className="space-y-3">
          {hidden}
          <Check name="enabled" label="Agent enabled" defaultChecked={config.enabled} disabled={!admin} />
          <Check name="outage" label="Simulate an agent outage" defaultChecked={config.outage} disabled={!admin} />
          <p className="text-caption text-muted">
            {agent.hardBlock ? "This agent can block options. While it is off or offline, the options it checks are blocked until a person releases them. " : "While off or offline, its checks show as Unknown and it publishes nothing new. "}
            {agent.failureMode}
          </p>
          {admin ? (
            <button type="submit" className="btn-primary">
              Save power
            </button>
          ) : (
            <p className="text-caption text-muted">Only an administrator can change power.</p>
          )}
        </form>
      </Panel>

      {defs.length ? (
        <Panel title="Thresholds and assumptions">
          <form key={defs.map((d) => model.settings.params[d.key]).join()} action={saveParams} className="space-y-5">
            {hidden}
            <div className="grid gap-5 sm:grid-cols-2">
              {defs.map((d) => (
                <Field
                  key={d.key}
                  label={`${d.label}${d.unit ? ` (${d.unit})` : ""}`}
                  hint={`${d.help} Range ${d.min}–${d.max}. Default ${d.default}. ${PROVENANCE[d.provenance]}.`}
                >
                  <input type="number" name={`param:${d.key}`} defaultValue={model.settings.params[d.key]} min={d.min} max={d.max} step={d.step} required className="field" />
                </Field>
              ))}
            </div>
            <Field label="Reason for the change" hint="Required when you override a value that comes from the source files.">
              <input name="reason" maxLength={500} className="field" />
            </Field>
            <button type="submit" className="btn-primary">
              Save thresholds
            </button>
          </form>
        </Panel>
      ) : null}

      <Panel title="Autonomy, channels and time budget">
        <form key={JSON.stringify(config)} action={saveBehavior} className="space-y-6">
          {hidden}
          <div>
            <h3 className="h3">Autonomy per action</h3>
            <p className="mt-1 text-caption text-muted">You can only make an action stricter than the spec allows.</p>
            <div className="mt-3 divide-y divide-hairline">
              {agent.actions.map((action) => (
                <div key={action.name} className="grid items-center gap-2 py-3 md:grid-cols-[1fr_20rem]">
                  <div>
                    <div className="text-ui text-ink">{action.label}</div>
                    {action.lockReason ? <div className="text-caption text-muted">{action.locked ? "Locked. " : ""}{action.lockReason}</div> : null}
                  </div>
                  <select
                    name={`autonomy:${action.name}`}
                    aria-label={`Autonomy: ${action.label}`}
                    defaultValue={config.autonomy[action.name]}
                    disabled={action.locked}
                    className="field disabled:opacity-60"
                  >
                    {allowedAutonomy(action).map((level) => (
                      <option key={level} value={level}>
                        {AUTONOMY_LABEL[level]}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="h3">Channels to people</h3>
            <p className="mt-1 text-caption text-muted">Only channels approved in the spec. The dashboard and decision queue stay on.</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {agent.channels.map((c) => (
                <Check key={c.id} name={`channel:${c.id}`} label={c.label} defaultChecked={config.channels[c.id]} disabled={c.locked} />
              ))}
            </div>
          </div>

          <div className="max-w-xs">
            <Field label="Time budget (seconds)" hint="Recorded target. Simulated agents answer immediately.">
              <input type="number" name="timeBudgetSec" defaultValue={config.timeBudgetSec} min={5} max={600} required className="field" />
            </Field>
          </div>

          <button type="submit" className="btn-primary">
            Save behavior
          </button>
        </form>
      </Panel>

      <Panel id="connections" title="Connected apps">
        {agent.apps.length === 0 ? <p className="text-ui text-muted">No connected apps.</p> : null}
        <div className="space-y-3">
          {agent.apps.map((app) => {
            const settings = model.settings.apps[app.id];
            return (
              <div key={app.id} className="rounded-control border border-hairline p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-ui font-semibold text-ink">{app.name}</span>
                  <AppStatusBadge value={appStatus(settings)} />
                </div>
                <form key={JSON.stringify(settings)} action={saveApp} className="mt-3 flex flex-wrap items-end gap-4">
                  <input type="hidden" name="appId" value={app.id} />
                  <input type="hidden" name="back" value={back} />
                  <Check name="enabled" label="Enabled" defaultChecked={settings.enabled} />
                  <Check name="failed" label="Simulate failure" defaultChecked={settings.failed} disabled={!admin} />
                  <div className="w-36">
                    <Field label="Simulated data age (min)">
                      <input type="number" name="dataAgeMin" defaultValue={settings.dataAgeMin} min={0} max={10000} required disabled={!admin} className="field disabled:opacity-60" />
                    </Field>
                  </div>
                  <div className="w-36">
                    <Field label="Maximum age (min)">
                      <input type="number" name="maxAgeMin" defaultValue={settings.maxAgeMin} min={1} max={1440} required className="field" />
                    </Field>
                  </div>
                  <button type="submit" className="btn-primary">
                    Save
                  </button>
                </form>
                <form action={testApp} className="mt-3">
                  <input type="hidden" name="appId" value={app.id} />
                  <input type="hidden" name="back" value={back} />
                  <button type="submit" className="btn-secondary h-8 px-3">
                    Test connection
                  </button>
                </form>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-caption text-muted">
          A failed or disabled app takes the agent offline. Data older than the maximum age makes it degraded.
        </p>
      </Panel>

      <Panel title="From the agent specification">
        <div className="grid gap-5 md:grid-cols-2">
          <List title="Triggers" items={agent.triggers} />
          <List title="Inputs" items={agent.inputs} />
          <List title="Tools" items={agent.tools} />
          <List title="Hard rules" items={agent.hardRules} />
          <List title="Never allowed" items={agent.forbidden} />
          <List title="Metrics" items={agent.metrics} />
          <List title="Regulatory rules" items={agent.regulatoryRules} />
          <List title="Escalation" items={agent.escalationMatrix.map(([p, text]) => `${p}: ${text}`)} />
        </div>
      </Panel>

      <Panel title="Locked rules">
        <ul className="space-y-2">
          {LOCKED_RULES.map((r) => (
            <li key={r.rule} className="flex gap-3 text-caption text-body">
              <Tag>{r.rule}</Tag>
              <span>{r.text}</span>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Restore defaults">
        <form action={restoreAgent}>
          {hidden}
          <button type="submit" className="btn-secondary">
            Restore all defaults for this agent
          </button>
        </form>
      </Panel>
    </>
  );
}
