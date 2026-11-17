import type { Metadata } from "next";
import { ConsoleShell } from "@/components/shell/console-shell";
import { loadSeed } from "@/lib/load-seed";
import { openConflicts } from "@/lib/open-conflicts";
import { systemVersion } from "@/lib/regulatory-engine";
import { listSpecifiedAgents } from "@/lib/specified-agents";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Questions and more info",
  description: "How the MCI ground-stop console works. Synthetic classroom data.",
};

const QUESTIONS: { href: string; label: string }[] = [
  { href: "#data", label: "What data is this console using?" },
  { href: "#graph", label: "How do the seats connect, and which agents are not built?" },
  { href: "#decisions", label: "Who decides, and what does a recorded choice do?" },
  { href: "#pause", label: "What happens when agents are paused?" },
  { href: "#agents", label: "What does a saved profile change?" },
  { href: "#declared-agents", label: "What is a declared agent?" },
  { href: "#settings", label: "Do channels and notifications leave the console?" },
  { href: "#export", label: "What is in the JSON export?" },
];

function approvalCount(): number {
  try {
    return openConflicts(loadSeed()).length;
  } catch {
    return 0;
  }
}

export default function HelpPage() {
  const version = systemVersion();
  const specified = listSpecifiedAgents().map((agent) => agent.name);
  return (
    <ConsoleShell active="help" approvals={approvalCount()}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-5 lg:px-6">
        <header>
          <h1 className="text-[28px] font-semibold tracking-tight text-ink">Questions and more info</h1>
          <p className="mt-1 max-w-2xl text-[13px] text-muted">
            How this console works. The boards keep the figures, labels, and controls used to operate the ground stop.
          </p>
        </header>

        <nav aria-label="Questions" className="rounded-2xl bg-canvas p-4 shadow-sm">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">On this page</h2>
          <ol className="mt-2 flex flex-col gap-1.5">
            {QUESTIONS.map((item) => (
              <li key={item.href}>
                <a href={item.href} className="text-[13px] font-medium text-primary hover:underline">
                  {item.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <section id="data" className="scroll-mt-16 rounded-2xl bg-canvas p-4 shadow-sm">
          <h2 className="text-[15px] font-semibold text-ink">What data is this console using?</h2>
          <div className="mt-2 flex flex-col gap-2 text-[13px] leading-relaxed text-on-surface">
            <p>
              The figures are synthetic classroom data for a Wednesday 12:20 MCI ground stop. Every seat reads one shared snapshot: the keynote, the disruption workbook, the schedule, and the tiers file.
            </p>
            <p>
              The clock in the header is that scenario clock, 12:20 CDT. It is not a live feed. This console has no live FAA feed and no live weather feed. If a source file cannot be read, the desk says so and does not invent a load, a fuel figure, or an A31 position.
            </p>
          </div>
        </section>

        <section id="graph" className="scroll-mt-16 rounded-2xl bg-canvas p-4 shadow-sm">
          <h2 className="text-[15px] font-semibold text-ink">How do the seats connect, and which agents are not built?</h2>
          <div className="mt-2 flex flex-col gap-2 text-[13px] leading-relaxed text-on-surface">
            <p>
              Agent system {version}. Five seats read that same snapshot and never call each other: Weather / ATC, Dispatch, Crew, Passenger, and Maintenance. Each one reports to the Orchestrator. The Orchestrator does not call them, and it does not divert the flight.
            </p>
            <p>
              The file also specifies {specified.join(", ")}. They are drawn on the agent graph as specified and not in this run. They have no deterministic tool here, so they do not block, rank, or change an option.
            </p>
            <p>
              The Orchestrator routes every option through the regulatory engine: hold or continue to MCI, divert to STL, and return to DEN. The engine is a deterministic tool, not an agent. It marks each option COMPLIANT, AT_RISK, NONCOMPLIANT, UNKNOWN, or human review required. The Orchestrator ranks an option only when the state is COMPLIANT or AT_RISK, and only when exactly one option qualifies. Rule G12 says UNKNOWN is never COMPLIANT. On this snapshot none qualify, so nothing is ranked and no cost is attached.
            </p>
            <p>
              Strict recommend-only is on. Agents prepare drafts and alerts. An external write needs a human. Rule G24 says every external integration is simulated. Channels on this console are simulated, and nothing is sent.
            </p>
            <p>
              The queue then goes to the pilot in command and the dispatcher. Dashed lines are either a specified agent from the file or a declared agent from Settings. Neither is part of this run.
            </p>
          </div>
        </section>

        <section id="decisions" className="scroll-mt-16 rounded-2xl bg-canvas p-4 shadow-sm">
          <h2 className="text-[15px] font-semibold text-ink">Who decides, and what does a recorded choice do?</h2>
          <div className="mt-2 flex flex-col gap-2 text-[13px] leading-relaxed text-on-surface">
            <p>
              The pilot in command and the dispatcher decide. The COO sees the queue. An airborne aircraft must hold, continue, or divert, and that call stays with the pilot in command and the dispatcher.
            </p>
            <p>
              Recording a choice stores the option, a rationale, and a time on this console. It does not book a hotel, send a message, or change the schedule. Return to DEN is shown only after a person asserts that the return is still legal. That assertion is not a fuel calculation, so the option stays unranked.
            </p>
          </div>
        </section>

        <section id="pause" className="scroll-mt-16 rounded-2xl bg-canvas p-4 shadow-sm">
          <h2 className="text-[15px] font-semibold text-ink">What happens when agents are paused?</h2>
          <div className="mt-2 flex flex-col gap-2 text-[13px] leading-relaxed text-on-surface">
            <p>
              Pause all agents saves a paused flag in the local runtime state. The boards stay visible. On the agent graph the seats show as paused, and on Approvals a new choice cannot be recorded until you resume them.
            </p>
            <p>
              Opening a page still reads the same snapshot. Pausing does not book, send, or change the schedule.
            </p>
          </div>
        </section>

        <section id="agents" className="scroll-mt-16 rounded-2xl bg-canvas p-4 shadow-sm">
          <h2 className="text-[15px] font-semibold text-ink">What does a saved profile change?</h2>
          <div className="mt-2 flex flex-col gap-2 text-[13px] leading-relaxed text-on-surface">
            <p>
              A seat profile stores the name, the role, the rules, and the cannot-list in the local SQLite database. The saved name, role, and rules are what that seat shows after a refresh.
            </p>
            <p>
              Authority and rule ids stay on the regulatory contract. On save, the console writes those two fields back from the contract for that seat. A saved profile cannot change the seat&apos;s authority, and it cannot rank a destination. Ranking stays with the regulatory engine.
            </p>
          </div>
        </section>

        <section id="declared-agents" className="scroll-mt-16 rounded-2xl bg-canvas p-4 shadow-sm">
          <h2 className="text-[15px] font-semibold text-ink">What is a declared agent?</h2>
          <div className="mt-2 flex flex-col gap-2 text-[13px] leading-relaxed text-on-surface">
            <p>
              A declared agent is a sketch you add in Settings, for a department that is not built yet. It is stored locally and drawn on the agent graph. Its status is &quot;Declared, not in this run,&quot; or &quot;Off&quot; when it is disabled. The dashed lines are those declared connections.
            </p>
            <p>
              It does not run. This run is the five seats only. The specified agents named above are in the agent system file. A declared agent is one you add on top of that file. A declared agent has no deterministic tool behind it, so its authority can only be soft recommend or event producer. It cannot hard-block, and it cannot coordinate. It may connect to the five seats, the Orchestrator, and other declared agents. The console allows up to 12.
            </p>
          </div>
        </section>

        <section id="settings" className="scroll-mt-16 rounded-2xl bg-canvas p-4 shadow-sm">
          <h2 className="text-[15px] font-semibold text-ink">Do channels and notifications leave the console?</h2>
          <div className="mt-2 flex flex-col gap-2 text-[13px] leading-relaxed text-on-surface">
            <p>
              No. Theme, notification switches, channels, and the local log stay in the console database. Nothing leaves this console.
            </p>
            <p>
              Turning on ground stop, open conflicts, or agents paused writes one line in the local log and records that nothing was sent. Turning a switch off does not write a line. The switches do not send a message.
            </p>
            <p>
              Channels are email, phone, Slack, Microsoft Teams, and Telegram. Adding one stores the destination here. A test writes a local line that nothing was sent to that destination. There is no API key and no webhook.
            </p>
          </div>
        </section>

        <section id="export" className="scroll-mt-16 rounded-2xl bg-canvas p-4 shadow-sm">
          <h2 className="text-[15px] font-semibold text-ink">What is in the JSON export?</h2>
          <div className="mt-2 flex flex-col gap-2 text-[13px] leading-relaxed text-on-surface">
            <p>
              Download JSON builds a local snapshot of this console at the moment you click. The file includes the rule, system, and seed versions, the five seat reports, the Orchestrator&apos;s options and whether any option is ranked, open conflicts, the runtime state, and saved profiles.
            </p>
            <p>
              The browser downloads that file. It is not sent anywhere. The snapshot is still synthetic classroom data, and a recorded choice in it did not book, send, or change the schedule.
            </p>
          </div>
        </section>
      </div>
    </ConsoleShell>
  );
}
