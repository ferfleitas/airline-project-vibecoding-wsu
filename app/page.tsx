import { OperationsBrief } from "@/components/landing/operations-brief";
import { SourcesFailed } from "@/components/desk/desk-states";
import { loadBackoffice } from "@/lib/backoffice-data";

export const dynamic = "force-dynamic";

export default function HomePage() {
  try {
    const snapshot = loadBackoffice();
    return (
      <OperationsBrief
        seed={snapshot.seed}
        reports={snapshot.reports}
        orchestration={snapshot.orchestration}
        registry={snapshot.registry}
      />
    );
  } catch {
    return <SourcesFailed />;
  }
}
