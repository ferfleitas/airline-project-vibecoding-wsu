import Link from "next/link";
import { notFound } from "next/navigation";
import { ConflictsTable } from "@/components/conflicts-table";
import { DecisionCard } from "@/components/decision-card";
import { Flash, Panel, type PageQuery } from "@/components/ui";
import { requireUser } from "@/lib/server/auth";
import { loadModel } from "@/lib/server/model";
import { canSee } from "@/lib/server/permissions";

export default async function SuggestionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: PageQuery }) {
  const user = await requireUser();
  const { id } = await params;
  const query = await searchParams;
  const model = loadModel();
  const decision = model.decisions.find((d) => d.id === id);
  if (!decision || !canSee(user, decision.visibleTo)) notFound();

  return (
    <>
      <Link href="/suggestions" className="text-ui font-medium text-primary hover:text-primary-pressed">
        ← All suggestions
      </Link>
      <Flash query={query} />
      <DecisionCard decision={decision} user={user} permissions={model.permissions} />
      {decision.id === "dec-a31-airborne" ? (
        <Panel title="A31: data that conflicts between sources">
          <ConflictsTable conflicts={model.scenario.conflicts} />
        </Panel>
      ) : null}
    </>
  );
}
