import { Suspense } from "react";
import { AirportBoard } from "@/components/airport/airport-board";
import { SourcesFailed } from "@/components/desk/desk-states";
import { loadSchedule, loadSeed } from "@/lib/load-seed";
import { openConflicts } from "@/lib/open-conflicts";

export const dynamic = "force-dynamic";

export default function AirportPage() {
  try {
    const schedule = loadSchedule();
    const approvals = openConflicts(loadSeed()).length;
    return (
      <Suspense fallback={<p className="p-6 text-[13px] text-muted">Reading the departure bank.</p>}>
        <AirportBoard schedule={schedule} approvals={approvals} />
      </Suspense>
    );
  } catch {
    return <SourcesFailed />;
  }
}
