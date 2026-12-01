# Ops Console: an agentic AI backoffice for airline disruptions

**A multi-agent decision desk for a severe-storm ground stop at Kansas City (MCI).** Twelve department agents watch their own data, flag problems and propose options. An orchestrator ranks those options under a fixed priority order: safety, then legality, then vulnerable passengers, then the network, then cost. People make every decision.

> **Class exercise. Everything is simulated.** The data is synthetic. The agents are deterministic TypeScript, not language models. App connections, outages and alerts are simulated. No FAA, airline or vendor system is contacted, and no message is sent.

---

## The problem

On Wednesday at 12:20, the FAA turns the MCI ground delay program into a **ground stop**. Storms are expected to hit in several waves between 11:00 and 19:00, so nobody can say when the airport reopens. The airline has a bank of 67 departures, about 8,600 passengers connecting through MCI, aircraft already in the air, and crews whose duty clocks keep running.

One of those aircraft is the test case, **flight A31**: in the air from Denver with 158 passengers, 42 of them connecting and 3 in wheelchairs, 4 h 20 min of crew duty left and about 55 minutes of fuel to hold or divert. Should it hold, divert to the nearest airport (STL, OMA, DSM, ICT or TUL), or divert to a stronger station that protects the network better?

The answer depends on many people at once:

- **Weather and ATC** say whether the stop could lift before the fuel runs out.
- **Crew scheduling** knows whether the crew is still legal after a diversion.
- **Maintenance** knows where each aircraft has to be and by when.
- **Customer service** knows who will miss a connection or needs help getting off the plane.
- **Logistics** knows which alternate airport has gates, staff and hotel rooms.
- **Network planning** knows what tomorrow morning looks like if this aircraft ends up in the wrong city.

Today this information sits in spreadsheets, schedules and phone calls. **People become the bottleneck.** Each of them collects facts by hand while the fuel clock runs down, and the facts often disagree with each other. The COO's directive is: *safety first; in 30 minutes, tell me what we know, what we don't know, what is urgent, what can wait, and which decisions must stay with a person.*

## How Ops Console helps

| Before | With Ops Console |
|---|---|
| Facts collected by phone and spreadsheet | Each department's agent reads its own data and states what it found, with its confidence and assumptions |
| Conflicting numbers merged quietly or lost | Conflicts are shown side by side, and "what we know / what we don't know" is part of every decision |
| Unsafe or illegal options discovered late | Safety, Legal, Maintenance and Crew agents **hard-block** an option automatically, and only an administrator can release it, with a written reason |
| Unclear who decides | Every suggestion has an owner department. Escalating it moves it to the COO, and the audit trail records each step |
| Stale information used without anyone noticing | Old data marks an agent as degraded. Stale safety data blocks options outright |
| Decisions forgotten after the event | A downloadable PDF incident report lists every problem with its solution, who was involved and what was decided |

### The central idea

> **Agents recommend. People decide.**

AI is used where it helps most: collecting data, checking rules and ranking options, all within seconds. People keep every decision that has safety, legal, workforce, financial or customer consequences. Nothing irreversible happens without a person approving it, and a person can stop any agent at any time.

## Features

- **Twelve department agents plus an orchestrator.** Operations, Crew Scheduling, Maintenance, Safety, Legal, Customer Service, Finance, Weather/ATC, Airport Logistics, Network Planning, Communications and the COO's orchestrator. They are defined in [`disruption_agent_system_v2.json`](disruption_agent_system_v2.json).
- **Decision inbox.** Accept an option, reject it or escalate it. Each option shows the tradeoffs, the hard blocks and the agents it affects.
- **Fixed priority order.** Safety > Legality > Vulnerable passengers > Network recovery > Cost.
- **Alerts with priorities P0 to P3.** Acknowledgment deadlines, overdue tracking and backup contacts.
- **Administrator control center.** Turn each agent on or off, set its thresholds, autonomy and channels, simulate an outage, or restart the scenario.
- **Roles and permissions.** Administrator, department manager and read-only viewer.
- **Append-only audit log** with filters.
- **Incident report** as PDF or Markdown: every problem, or one at a time.
- **Light, dark and device theme.**

## Tools used

| Area | Tool |
|---|---|
| AI pair programmer | **Claude Code** (Anthropic), used to plan, write, test and review the whole app |
| Framework | **Next.js 15** (App Router, server actions) and **React 19** |
| Language | **TypeScript** |
| Styling | **Tailwind CSS**, with a custom design system ([`docs/DESIGN.md`](docs/DESIGN.md)) |
| Database | **SQLite** built into Node.js 22 (`node:sqlite`) |
| PDF reports | **PDFKit** |
| Tests | **Vitest** |
| Data import | **Python 3** (standard library only), which converts the Excel and Word sources into JSON |
| Source data | Course keynote (PDF), daily schedule (Word), disruption workbook and flight tiers (Excel) |
| Version control | **Git** and **GitHub**, with work merged through pull requests |

## The process

The project was built by **vibecoding**: working with Claude Code in a loop of prompting, letting it read files and run tools, checking the result, and repeating.

1. **Understand the case.** We read the course keynote day by day, from the normal Tuesday morning to the Wednesday 12:20 ground stop, along with the schedule, the disruption workbook and the tier sheet.
2. **Design the agent system.** We wrote [`disruption_agent_system_v2.json`](disruption_agent_system_v2.json). It defines the global rules, who may block what, the autonomy levels, the conflict-resolution protocol, how the system behaves when parts fail, and A31 as a test scenario rather than a special case in the code.
3. **Plan before coding.** We documented the first slice and its architecture in [`docs/A31-ground-stop-plan.md`](docs/A31-ground-stop-plan.md) and [`docs/INITIAL_ARCHITECTURE.md`](docs/INITIAL_ARCHITECTURE.md). Every number had to trace back to a source file, and no language model would invent operational facts.
4. **Import the data.** [`scripts/import_seed.py`](scripts/import_seed.py) turns the source files into versioned JSON in `data/seed/`.
5. **Build in small steps.** We started with a role-based backoffice, then added login, roles and the agent control panel. After that came a redesign, plain-language alerts, the live flights page and the PDF incident report. Each step went through a branch and a pull request.
6. **Verify.** Vitest covers the engine, the locks, permissions, sessions, the audit log and the report. We also checked each change in the running app.

## Run it

Requires **Node.js 22.13 or newer**, because the app uses the built-in SQLite.

```bash
npm install
npm run dev        # http://localhost:3847
```

- Production: `npm run build && npm start`
- Tests and type check: `npm test` and `npm run typecheck`
- Re-import the source data: `npm run import-seed`

Node prints `ExperimentalWarning: SQLite is an experimental feature`. This is expected.

Data is stored in `data/runtime/backoffice.sqlite`, which is not versioned. To reset users, settings and history, stop the app and delete that file.

## Demo accounts

Every account uses the password `1234`.

| Username | Department | Level |
|---|---|---|
| `admin` | COO / Admin | Administrator |
| `operations`, `crew`, `maintenance`, `safety`, `legal`, `customer` | Same name | Manager |
| `finance`, `weather`, `logistics`, `network`, `comms` | Same name | Manager |
| `viewer` | Operations | Viewer (read-only) |

## Try it

The header shows the **scenario clock**. It reads Wednesday 12:20 CDT when the database is created or the scenario is restarted, then runs in real time, as do the alert response times. **Restart the scenario before a demo.** Fuel margins stay at the 12:20 reading, and the A31 suggestion says when its decision time has passed.

1. Sign in as `crew`, open the reserve-crew suggestion and escalate it. You can no longer accept it.
2. Sign in as `admin` and accept the A31 suggestion. Then go to **Departments → Operations** and change **A31 fuel flexibility** (a reason is required). The suggestion now asks for re-review.
3. In **Departments → Crew Scheduling**, turn on **Simulate an agent outage**. Options that depend on crew duty are blocked.
4. Open **Report** and download the PDF incident report.
5. In the **Control center**, click **Restart scenario** to reset the clock and clear decisions and acknowledgments. Settings, users and the audit log are kept.

## Pages

| Page | Who | What |
|---|---|---|
| `/dashboard` | Departments | The department's question, its figures, decisions waiting, alerts, agent status |
| `/suggestions` | Everyone | Decisions; open one to compare options, then accept, reject or escalate it |
| `/status` | Departments | My agent: what it may do, its apps and recent activity |
| `/alerts` | Everyone | Alerts by priority (P0–P3), acknowledgment, overdue items |
| `/report` | Everyone | Department report as PDF or Markdown |
| `/settings` | Everyone | Theme and password |
| `/admin` | Admin | Control center: every agent connected to the orchestrator |
| `/admin/agents` | Admin | Per agent: power, thresholds, autonomy, channels, connections, restore defaults |
| `/admin/flights` | Admin | Flight board at the 12:20 ground stop |
| `/admin/connections` | Admin | Every app and its status |
| `/admin/alerts` | Admin | Response times, channels, recipients, backup contacts |
| `/admin/users` | Admin | Users, departments, levels, permissions |
| `/admin/audit` | Admin | Append-only audit log with filters |

An administrator can let managers configure their own department's agent under **Users and access → Permissions**.

## Rules the system enforces

- **Who decides.** Each suggestion belongs to one department. Setting an action to "Person decides" moves it to the COO. Administrators can decide anything.
- **Escalation.** Once a suggestion is escalated, only an administrator can decide it.
- **Hard blocks.** An option that fails a safety, legal, crew, maintenance or fuel check is blocked. Only an administrator can release it, and only with a written reason. The release stops applying if the block changes.
- **Re-review.** If settings or inputs change after an approval, the suggestion shows "Needs re-review".
- **Agent health.** If an app fails or is turned off, its agent goes offline. Old data marks the agent as degraded. When a hard-block agent is offline, the options it checks are blocked, and stale safety data blocks them too. While the orchestrator is offline, nothing is ranked.
- **Locks.** Autonomy can only be made stricter than the spec allows. External actions always need a person. Regulatory values and the priority order cannot be edited.

## Project structure

```
app/                  pages, server actions, report download
components/           shared interface parts
lib/engine/           agent catalog, settings and locks, one module per agent, orchestration (pure code)
lib/server/           SQLite, permissions, sessions, business rules, report and PDF
tests/                engine, locks, permissions, sessions, audit log, incident report
data/seed/            imported source data
docs/                 plan, initial architecture, design system
scripts/              source-data importer
disruption_agent_system_v2.json   agent specification (source of truth)
regulatory_rules_v1.json          regulatory rules (not yet evaluated by the engine)
```

## Limitations

- The agents are rule-based code. No language model makes operational claims, by design.
- `regulatory_rules_v1.json` is not yet evaluated by the engine.
- The Wednesday 18:00 scenario, recovering from a hub that is down, is out of scope.
- The integrations are simulation adapters, not real airline systems.
