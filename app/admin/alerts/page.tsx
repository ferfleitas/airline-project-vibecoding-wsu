import { restoreGlobal, saveAlerts } from "@/app/actions/settings";
import { NotificationList } from "@/components/notifications";
import { Flash, Hero, Panel, type PageQuery } from "@/components/ui";
import { ALERT_CHANNELS, PRIORITIES, PRIORITY_LABEL, PRIORITY_MEANING, channelRule } from "@/lib/engine/alerts";
import { DEPARTMENTS } from "@/lib/engine/catalog";
import { requireAdmin } from "@/lib/server/auth";
import { loadModel, notificationsFor } from "@/lib/server/model";

export default async function AlertRulesPage({ searchParams }: { searchParams: PageQuery }) {
  const user = await requireAdmin();
  const query = await searchParams;
  const model = loadModel();
  const { alerts } = model;
  const overdue = notificationsFor(model, user).filter((n) => n.overdue);

  return (
    <>
      <Flash query={query} />
      <Hero eyebrow="Administration" title="Alert rules" description="Response times, channels and contacts. Messages are not actually sent by this prototype." />

      <form key={JSON.stringify(alerts)} action={saveAlerts} className="space-y-6">
        <input type="hidden" name="back" value="/admin/alerts" />
        <Panel title="Priorities">
          <div className="relative overflow-x-auto">
            <table className="data-table min-w-[760px]">
              <thead>
                <tr>
                  <th>Alert level</th>
                  <th>Respond within (s)</th>
                  {ALERT_CHANNELS.map((c) => (
                    <th key={c.id}>{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PRIORITIES.map((p) => (
                  <tr key={p}>
                    <td>
                      <div className="text-ui font-semibold text-ink">{PRIORITY_LABEL[p]}</div>
                      <div className="mt-1 max-w-xs text-caption text-muted">{PRIORITY_MEANING[p]}</div>
                    </td>
                    <td>
                      <input type="number" name={`ack:${p}`} aria-label={`${PRIORITY_LABEL[p]} response time`} defaultValue={alerts.ackSeconds[p]} min={0} max={604800} required className="field w-28" />
                    </td>
                    {ALERT_CHANNELS.map((c) => {
                      const rule = channelRule(p, c.id);
                      return (
                        <td key={c.id}>
                          <input
                            type="checkbox"
                            name={`channel:${p}:${c.id}`}
                            aria-label={`${PRIORITY_LABEL[p]} ${c.label}${rule !== "optional" ? ` (${rule})` : ""}`}
                            title={rule === "optional" ? undefined : rule === "required" ? "Required" : "Not allowed"}
                            defaultChecked={alerts.channels[p].includes(c.id)}
                            disabled={rule !== "optional"}
                            className="h-4 w-4 accent-primary"
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-caption text-muted">Greyed boxes are fixed by policy. 0 seconds means no acknowledgment is needed (For information only).</p>
        </Panel>

        <Panel title="Recipients and backup contacts">
          <div className="relative overflow-x-auto">
            <table className="data-table min-w-[760px]">
              <thead>
                <tr><th>Department</th><th>Recipients</th><th>Backup contact</th><th>Backup channel</th></tr>
              </thead>
              <tbody>
                {DEPARTMENTS.map((d) => (
                  <tr key={d.id}>
                    <td className="text-ui font-semibold text-ink">{d.name}</td>
                    <td><input name={`recipients:${d.id}`} aria-label={`${d.name} recipients`} defaultValue={alerts.departments[d.id].recipients} required maxLength={200} className="field" /></td>
                    <td><input name={`backup:${d.id}`} aria-label={`${d.name} backup contact`} defaultValue={alerts.departments[d.id].backupName} required maxLength={100} className="field" /></td>
                    <td>
                      <select name={`backupChannel:${d.id}`} aria-label={`${d.name} backup channel`} defaultValue={alerts.departments[d.id].backupChannel} className="field">
                        <option value="phone">Phone</option>
                        <option value="pager">Pager</option>
                        <option value="sms">SMS</option>
                        <option value="email">Email</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <button type="submit" className="btn-primary">
          Save alert rules
        </button>
      </form>

      <form action={restoreGlobal}>
        <input type="hidden" name="key" value="alerts" />
        <input type="hidden" name="back" value="/admin/alerts" />
        <button type="submit" className="btn-secondary">
          Restore default alert rules
        </button>
      </form>

      <Panel title={`Overdue alerts · ${overdue.length}`}>
        <NotificationList items={overdue} alerts={alerts} back="/admin/alerts" />
      </Panel>
    </>
  );
}
