import type { ReactNode } from "react";
import Link from "next/link";
import { ConsoleShell } from "@/components/shell/console-shell";

export function DeskFrame({ children, active = "overview" }: { children: ReactNode; active?: "overview" | "agents" | "airport" | "approvals" }) {
  return (
    <ConsoleShell active={active}>
      <div className="mx-auto w-full max-w-3xl p-4 lg:p-6">{children}</div>
    </ConsoleShell>
  );
}

export function SourcesFailed() {
  return (
    <DeskFrame>
      <h1 className="text-[28px] font-semibold tracking-tight text-ink">Sources failed to load</h1>
      <p className="mt-3 text-[14px] text-muted">
        The schedule, the tiers sheet, the disruption workbook, or the keynote seed is missing or unreadable. This desk will not invent an A31 position, a load, or a fuel figure.
      </p>
      <Link href="/" className="mt-6 inline-flex h-9 items-center rounded-full bg-action px-4 text-[13px] font-semibold text-on-action">
        Back to overview
      </Link>
    </DeskFrame>
  );
}

export function EmptySnapshot() {
  return (
    <DeskFrame active="approvals">
      <h1 className="text-[28px] font-semibold tracking-tight text-ink">No A31 snapshot is on the desk</h1>
      <p className="mt-3 text-[14px] text-muted">
        The sources loaded, and the ground stop is still the problem, but there is no A31 picture to decide. There is nothing to divert.
      </p>
      <Link href="/" className="mt-6 inline-flex h-9 items-center rounded-full bg-action px-4 text-[13px] font-semibold text-on-action">
        Back to overview
      </Link>
    </DeskFrame>
  );
}

export function DeskLoading() {
  return (
    <DeskFrame active="approvals">
      <h1 className="text-[28px] font-semibold tracking-tight text-ink">Reading the sources</h1>
      <p className="mt-3 text-[14px] text-muted">
        Reading the schedule, the tiers sheet, the disruption workbook, and the keynote. No recommendation until those sources are in.
      </p>
    </DeskFrame>
  );
}
