import { Hero, Panel, when } from "@/components/ui";
import { DEPARTMENTS, departmentName, isDepartmentId } from "@/lib/engine/catalog";
import { requireAdmin } from "@/lib/server/auth";
import { auditEntries } from "@/lib/server/repo";

const CATEGORIES = [
  { id: "decision", label: "Decisions" },
  { id: "settings", label: "Settings" },
  { id: "users", label: "Users" },
  { id: "access", label: "Access" },
];

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ department?: string; category?: string; q?: string }> }) {
  await requireAdmin();
  const query = await searchParams;
  const department = query.department && isDepartmentId(query.department) ? query.department : "";
  const category = CATEGORIES.find((c) => c.id === query.category)?.id ?? "";
  const search = (query.q ?? "").slice(0, 100);
  const entries = auditEntries({ departmentId: department, category, search, limit: 300 });

  return (
    <>
      <Hero eyebrow="Administration" title="Audit log" description="Every decision, release, setting and account change. Entries cannot be edited or deleted." />
      <Panel title="Filter">
        <form className="flex flex-wrap items-end gap-3">
          <select name="department" defaultValue={department} aria-label="Department" className="field w-auto">
            <option value="">All departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <select name="category" defaultValue={category} aria-label="Category" className="field w-auto">
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
          <input name="q" defaultValue={search} placeholder="Search text" aria-label="Search text" className="field w-full max-w-xs" />
          <button type="submit" className="btn-primary">Apply</button>
        </form>
      </Panel>
      <Panel title={`${entries.length} entries${entries.length === 300 ? " (latest 300)" : ""}`}>
        {entries.length === 0 ? <p className="text-ui text-muted">No entries match.</p> : null}
        <div className="relative overflow-x-auto">
          <table className="data-table min-w-[760px]">
            <thead>
              <tr><th>Time (UTC)</th><th>Person</th><th>Action</th><th>Target</th><th>Detail</th></tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.id}>
                  <td className="whitespace-nowrap font-mono">{when(e.at)}</td>
                  <td>
                    <div className="text-ink">{e.actor}</div>
                    <div className="text-muted">{isDepartmentId(e.departmentId) ? departmentName(e.departmentId) : e.departmentId}</div>
                  </td>
                  <td>{e.action}</td>
                  <td>{e.target}</td>
                  <td className="max-w-md break-words">{e.detail || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
