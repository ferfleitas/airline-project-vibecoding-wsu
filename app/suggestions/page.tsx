import Link from "next/link";
import { SuggestionsTable } from "@/components/suggestions-table";
import { Flash, Hero, Panel } from "@/components/ui";
import { DEPARTMENTS, agentName, isDepartmentId } from "@/lib/engine/catalog";
import { requireUser } from "@/lib/server/auth";
import { loadModel } from "@/lib/server/model";
import { canSee, isAdmin, suggestionActions } from "@/lib/server/permissions";

const VIEWS = [
  { id: "open", label: "Open" },
  { id: "closed", label: "Closed" },
  { id: "all", label: "All" },
] as const;

export default async function SuggestionsPage({ searchParams }: { searchParams: Promise<{ msg?: string; error?: string; view?: string; department?: string; q?: string }> }) {
  const user = await requireUser();
  const query = await searchParams;
  const model = loadModel();
  const actions = suggestionActions(user, model.permissions);
  const view = VIEWS.find((v) => v.id === query.view)?.id ?? "open";
  const q = (query.q ?? "").trim().toLowerCase();
  const department = query.department && isDepartmentId(query.department) ? query.department : "";

  const rows = model.decisions
    .filter((d) => canSee(user, d.visibleTo))
    .filter((d) => view === "all" || d.pending === (view === "open"))
    .filter((d) => !department || d.approver === department)
    .filter((d) => !q || `${d.title} ${d.subject} ${d.summary} ${agentName(d.agentId)}`.toLowerCase().includes(q));

  return (
    <>
      <Flash query={query} />
      <Hero eyebrow="Decisions" title="Approvals" description={`Agents prepare the options. ${actions ? `Open a suggestion to ${actions} it.` : "Your account can read suggestions but not decide them."}`} />
      <Panel
        title={`${rows.length} suggestion${rows.length === 1 ? "" : "s"}${q ? ` for “${q}”` : ""}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {VIEWS.map((v) => (
              <Link
                key={v.id}
                href={`/suggestions?view=${v.id}${department ? `&department=${department}` : ""}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
                aria-current={view === v.id ? "page" : undefined}
                className={view === v.id ? "btn-primary h-8 px-3" : "btn-secondary h-8 px-3"}
              >
                {v.label}
              </Link>
            ))}
            {isAdmin(user) ? (
              <form className="flex items-center gap-2">
                <input type="hidden" name="view" value={view} />
                <input type="hidden" name="q" value={q} />
                <select name="department" defaultValue={department} aria-label="Deciding department" className="field h-8 w-auto py-0">
                  <option value="">All departments</option>
                  {DEPARTMENTS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <button type="submit" className="btn-secondary h-8 px-3">
                  Filter
                </button>
              </form>
            ) : null}
          </div>
        }
      >
        <SuggestionsTable decisions={rows} />
      </Panel>
    </>
  );
}
