import { Suspense } from "react";
import { DecisionRoom } from "@/components/desk/decision-room";

export const dynamic = "force-dynamic";

export default function DeskPage() {
  return (
    <Suspense fallback={null}>
      <DecisionRoom />
    </Suspense>
  );
}
