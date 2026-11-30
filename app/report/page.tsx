import { Flash, Hero, Panel, Stat, Tag, when, type PageQuery } from "@/components/ui";
import { requireUser } from "@/lib/server/auth";
import { loadModel } from "@/lib/server/model";
import { has } from "@/lib/server/permissions";
import { buildReport } from "@/lib/server/report";

export default async function ReportPage({ searchParams }: { searchParams: PageQuery }) {
  const user = await requireUser();
  const query = await searchParams;
  const model = loadModel();
  const report = buildReport(model, user);

  return (
    <>
      <Flash query={query} />
      <Hero eyebrow={`Report · ${report.scope}`} title={report.title} description={report.summary}>
        {has(user, model.permissions, "report.download") ? (
          <>
            <a href="/api/report/pdf" className="btn bg-canvas text-ink hover:bg-surface-raised">
              Download PDF
            </a>
            <a href="/api/report" className="btn border border-on-command/40 text-on-command hover:bg-white/10">
              Markdown
            </a>
          </>
        ) : null}
        <span className="text-caption text-on-command/70">Generated {when(report.generatedAt)} UTC</span>
      </Hero>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Open problems" value={report.problems.filter((p) => p.status === "Open").length} tone="critical" />
        <Stat label="Suggestions" value={report.decisions.length} />
        <Stat label="Agent activities" value={report.activity.length} tone="success" />
      </div>

      <Panel title="Suggestions and decisions">
        <div className="space-y-4">
          {report.decisions.map((d) => (
            <div key={d.title} className="rounded-control border border-hairline p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-ui font-semibold text-ink">{d.title}</span>
                <Tag tone="primary">{d.status}</Tag>
                <Tag>Decides: {d.approver}</Tag>
              </div>
              <dl className="mt-3 grid gap-3 text-caption md:grid-cols-2">
                <div><dt className="text-muted">Agent recommendation</dt><dd className="text-body">{d.recommended}</dd></div>
                <div><dt className="text-muted">Chosen option</dt><dd className="text-body">{d.chosen}</dd></div>
                <div><dt className="text-muted">Decided by</dt><dd className="text-body">{d.decidedBy}</dd></div>
                <div><dt className="text-muted">Comment</dt><dd className="text-body">{d.comment}</dd></div>
                {d.escalation !== "—" ? <div className="md:col-span-2"><dt className="text-muted">Escalation</dt><dd className="text-body">{d.escalation}</dd></div> : null}
              </dl>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Problems" action={<a href="/api/report/pdf" className="btn-secondary h-8 px-3">Full PDF report</a>}>
        <div className="relative overflow-x-auto">
          <table className="data-table min-w-[640px]">
            <thead>
              <tr><th>Severity</th><th>Problem</th><th>Agent</th><th>Possible solution</th><th>State</th><th>PDF</th></tr>
            </thead>
            <tbody>
              {report.problems.map((p) => (
                <tr key={p.title}>
                  <td className="capitalize">{p.severity}</td>
                  <td className="text-ui font-semibold text-ink">{p.title}</td>
                  <td>{p.agent}</td>
                  <td>{p.suggestion}</td>
                  <td>{p.status}</td>
                  <td>
                    <a href={`/api/report/pdf?issue=${encodeURIComponent(p.id)}`} className="font-medium text-primary">
                      Download
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Audit log">
        {report.audit.length === 0 ? <p className="text-ui text-muted">No actions recorded yet.</p> : null}
        <ol className="divide-y divide-hairline">
          {report.audit.slice(0, 50).map((a) => (
            <li key={a.id} className="break-words py-3 text-caption text-body">
              <span className="font-mono text-muted">{when(a.at)}</span> · <span className="font-semibold text-ink">{a.actor}</span>: {a.action}{" "}
              <span className="text-muted">({a.target}) {a.detail}</span>
            </li>
          ))}
        </ol>
      </Panel>

      {report.indicators.length ? (
        <Panel title="Network indicators">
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

      <p className="text-caption text-muted">Synthetic exercise data. Agents are simulated and only recommend; people decide.</p>
    </>
  );
}
