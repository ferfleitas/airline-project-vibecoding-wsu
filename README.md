# Ops Console: an agentic AI backoffice for airline disruptions

**A multi-agent decision desk for a severe-storm ground stop at Kansas City (MCI).** Eleven department agents watch their own data, flag problems and propose options. An orchestrator, the twelfth agent, ranks those options under a fixed priority order: safety, then legality, then vulnerable passengers, then the network, then cost. People make every decision.

> **Class exercise. Everything is simulated.** The data is synthetic. The agents are deterministic TypeScript, not language models. App connections, outages and alerts are simulated. No FAA, airline or vendor system is contacted, and no message is sent.

**Contents:** [Quick start](#quick-start) · [Demo walkthrough](#demo-walkthrough) · [The problem](#the-problem) · [How it helps](#how-ops-console-helps) · [What is in the app](#what-is-in-the-app) · [How it works](#how-it-works) · [Tools and process](#tools-and-process) · [Project structure](#project-structure) · [Limitations](#limitations)

---

## Quick start

Requires **Node.js 22.13 or newer**, because the app uses the SQLite built into Node.

```bash
npm install
npm run dev        # http://localhost:3847
```

| Task | Command |
|---|---|
| Production build and start | `npm run build && npm start` |
| Tests | `npm test` |
| Type check | `npm run typecheck` |
| Re-import the source data (needs Python 3) | `npm run import-seed` |

Node prints `ExperimentalWarning: SQLite is an experimental feature`. This is expected.

> **Run it only on a network you trust.** `npm run dev` and `npm start` accept connections from other machines, and every demo account shares one short password.

### Demo accounts

Every account uses the password `1234`.

| Username | Department | Level |
|---|---|---|
| `admin` | COO / Admin | Administrator |
| `operations`, `crew`, `maintenance`, `safety`, `legal`, `customer` | Same name | Manager |
| `finance`, `weather`, `logistics`, `network`, `comms` | Same name | Manager |
| `viewer` | Operations | Viewer (read-only) |

### Data and reset

Users, settings, decisions and the audit log are stored in `data/runtime/backoffice.sqlite`, which is not versioned.

- **Before a demo**, restart the scenario: **Overview → Demo tools → Restart scenario**. It resets the clock and clears decisions, escalations, block releases, aircraft clearances and acknowledgments. Settings, users and the audit log are kept.
- **To reset everything**, stop the app and delete `data/runtime/backoffice.sqlite` and its `-wal` and `-shm` files. Do this too if an old database rejects the demo password.
- A password changed inside the app needs at least 8 characters. Five failed sign-ins lock a username for 15 minutes, and a session lasts 8 hours.

### Hosting a demo on Vercel

Set both environment variables in the Vercel project, then redeploy.

| Variable | Value |
|---|---|
| `BACKOFFICE_DB` | `/tmp/backoffice.sqlite` |
| `SESSION_SECRET` | A random text of at least 32 characters, for example from `openssl rand -hex 32` |

Without `SESSION_SECRET`, signing in returns to the sign-in page. Vercel runs several instances, each with its own temporary database, so:

- Decisions, settings, users, the audit log and the scenario clock can differ from one page to the next, and can be lost at any time. Run the app locally for a walkthrough that changes data.
- Signing out removes the cookie, but a copy of it stays valid for up to 8 hours. Changing a password does not end that session.
- Anyone with the address can sign in with the demo password.

### The scenario clock

The clock in the top bar reads **Wednesday 12:20 CDT** when the database is created or the scenario is restarted, then runs in real time, as do the alert response times. Fuel figures stay at the 12:20 reading. Once the A31 decision time passes (12:43 with the default settings), the app says so and asks for the actual fuel to be checked.

## Demo walkthrough

1. Sign in as `crew`. On **Home**, review the reserve-crew suggestion and choose **Escalate to COO**. The department can no longer accept it.
2. Sign in as `admin`. Review the A31 decision, compare the options, select any check to read the agent's note, then **Accept** and confirm.
3. Go to **Departments → Operations**, change **A31 fuel flexibility** under **Thresholds and assumptions** and give a reason. The A31 decision now shows **Needs re-review**.
4. Go to **Departments → Crew Scheduling**, turn on **Simulate an agent outage** and choose **Save power**. Options that depend on the crew check are blocked.
5. Open **Report** and download the PDF incident report.
6. Clean up: on both department pages choose **Restore all defaults for this agent**, then restart the scenario from **Overview → Demo tools**.
7. Sign in as `viewer` to see the read-only version.

## The problem

On Wednesday at 12:20, the FAA turns the MCI ground delay program into a **ground stop**. Storms are expected to hit in several waves between 11:00 and 19:00, so nobody can say when the airport reopens. The airline has 67 departures on its MCI schedule, about 8,600 passengers connecting through MCI in that window, aircraft already in the air, and crews whose duty clocks keep running.

One of those aircraft is the test case, **flight A31**: in the air from Denver with 158 passengers, 42 of them connecting and 3 in wheelchairs, 4 h 20 min of crew duty left and about 55 minutes of fuel to hold or divert. Should it hold, continue to MCI, divert to a nearby airport (STL, OMA, DSM, ICT or TUL), or divert to a stronger station that protects the network better?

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
| Conflicting numbers merged quietly or lost | Conflicting A31 sources are shown side by side, and each recommendation lists what is unknown |
| Options compared from memory | One table compares the open options against every agent's check |
| Unsafe or illegal options discovered late | A failed safety, legal, maintenance, crew or fuel check **blocks** the option; only an administrator can release it, with a written reason |
| Unclear who decides | Every suggestion has an owner department. Escalating it moves it to the COO, and the audit log records each step |
| Stale information used without anyone noticing | Old data marks an agent as degraded. Stale safety data blocks options outright |
| Decisions forgotten after the event | A downloadable PDF incident report lists every problem with its solution, who was involved and what was decided |

### The central idea

> **Agents recommend. People decide.**

AI is used where it helps most: collecting data, checking rules and ranking options. People keep every decision that has safety, legal, workforce, financial or customer consequences. Nothing irreversible happens without a person approving it, and an administrator can turn off any agent at any time.

## What is in the app

### Screens built around the role

- **Administrator (COO).** An overview with the decisions waiting for the COO, urgent problems, the next deadline, network figures and the state of all departments.
- **Department manager.** A home page that answers the department's own question, with a few figures, the decisions waiting, alerts, the department's agent and the decisions it follows.
- **Viewer.** The same pages as a manager, read-only.

| Department | Its question | Can block an option |
|---|---|---|
| COO / Admin (orchestrator) | What is the best overall decision? | No |
| Operations | What do we do next? | Yes, when the fuel is not enough |
| Crew Scheduling | Can this crew legally continue? | Yes |
| Maintenance | Which aircraft cannot fly again? | Yes |
| Safety | What is unsafe or blocked? | Yes |
| Legal | Where is the exposure? | Yes |
| Customer Service | Who needs help? | No |
| Finance | What will this cost? | No |
| Weather / ATC | What could happen? | No; it publishes and never decides |
| Airport Logistics | Where can we operate and house people? | No |
| Network Planning | How do we protect tomorrow? | No |
| Communications | Who must be told? | No |

### The decision screen

- Who decides, the current status and, for A31, the time left to decide.
- The recommendation with its confidence against the 0.70 threshold, next to **What we don't know**.
- A comparison table: one row per agent, with options that have identical checks sharing a column. Every check is **OK**, **Risk**, **Unknown** or **Not viable**, shown with an icon and a word. Unknown is grey and dashed so it never reads as OK.
- Blocked options listed apart, a fuel margin chart, conflicting sources and assumptions.
- **Accept**, **Reject** or **Escalate to COO**, depending on the account. Accepting and rejecting ask for confirmation.

### The rest

- **Alerts** at four levels (Emergency, Urgent, Important, For information), grouped by level and department, with response times and backup contacts.
- **Flight board** with the state of all 67 flights at 12:20 and the aircraft blocked by maintenance.
- **Agent controls** for the administrator: turn an agent on or off, change thresholds, autonomy, channels and connections, simulate an outage, and restore defaults.
- **Users, permissions** and an **append-only audit log** with filters.
- **Reports** as PDF or Markdown.
- Light, dark and device themes, with layouts for desktop and phone.

### Pages

| Page | Who | What |
|---|---|---|
| `/login` | Everyone | Sign in |
| `/dashboard` | Departments | Department home |
| `/suggestions` | Everyone | Decision list with search |
| `/suggestions/[id]` | Departments involved and admin | Compare options and decide |
| `/status` | Departments | My agent: what it may do, its apps and recent activity |
| `/alerts` | Everyone | Alerts and problems, acknowledgment |
| `/report` | Everyone | Department report as PDF or Markdown |
| `/settings` | Everyone | Theme and password |
| `/admin` | Admin | Overview |
| `/admin/flights` | Admin | Flight board |
| `/admin/agents` | Admin | All departments |
| `/admin/agents/[id]` | Admin, and managers if allowed | One agent's settings |
| `/admin/connections` | Admin | Every app and its status |
| `/admin/alerts` | Admin | Response times, channels, recipients, backup contacts |
| `/admin/users` | Admin | Users, departments, levels, permissions |
| `/admin/audit` | Admin | Audit log |

An administrator can let managers configure their own department's agent under **Users and access → Permissions by access level**.

## How it works

```text
data/seed/*.json + settings
        ↓
12 agent modules (lib/engine/agents)        add checks, suggestions and problems
        ↓
orchestrator (lib/engine/orchestrate.ts)    blocks, ranking, confidence, escalation
        ↓
page model (lib/server/model.ts)            merged with what people did (SQLite)
        ↓
pages, alerts, reports                      a person accepts, rejects or escalates
        ↓
audit log
```

The agents, their actions and their limits come from [`disruption_agent_system_v2.json`](disruption_agent_system_v2.json).

**Confidence** starts at 0.85 and loses 0.10 for each unknown check and 0.05 for each risk and each stale source. It stays between 0.30 and 0.95. A low score does not hide the recommendation: it is labelled *low confidence* and its gaps are listed. With the default settings, the A31 recommendation (divert to OMA) scores 0.35 because five of its nine checks have no confirmed data.

### Rules the system enforces

- **Who decides.** Each suggestion belongs to one department. Setting an action to "Person decides" moves it to the COO. Administrators can decide anything.
- **Escalation.** Once a suggestion is escalated, only an administrator can decide it.
- **Hard blocks.** An option that fails a safety, legal, crew, maintenance or fuel check is blocked. Only an administrator can release it, and only with a written reason. The release stops applying if the block changes.
- **Closed decisions.** An accepted or rejected suggestion cannot be reopened on its own page. Restarting the scenario clears all decisions.
- **Re-review.** If settings or inputs change after an approval, the suggestion shows "Needs re-review".
- **Agent health.** If an app fails or is turned off, its agent goes offline. Old data marks the agent as degraded. When a hard-block agent is offline, the options it checks are blocked, and stale safety data blocks them too. While the orchestrator is offline, nothing is ranked.
- **Locks.** Autonomy can only be made stricter than the spec allows. External actions always need a person. Regulatory values and the priority order cannot be edited.
- **Honest gaps.** Where the sources give nothing, the app says "Unknown" or "Not estimated". Exercise assumptions are marked as such.

## Tools and process

### Tools used

| Area | Tool |
|---|---|
| AI pair programmer | **Claude Code** (Anthropic), used to plan, write, test and review the app |
| Interface design | **Claude Design**, for the redesign mock-ups |
| Framework | **Next.js 15** (App Router, server actions) and **React 19** |
| Language | **TypeScript** |
| Styling | **Tailwind CSS**, with a custom design system ([`docs/DESIGN.md`](docs/DESIGN.md)) |
| Database | **SQLite** built into Node.js (`node:sqlite`) |
| PDF reports | **PDFKit** |
| Tests | **Vitest** |
| Data import | **Python 3** (standard library only) |
| Version control | **Git** and **GitHub** |

### Source data

| File | Content |
|---|---|
| `AIRLINE PROJECT  KEYNOTE(1).pdf` | Course keynote with the timeline of the storm |
| `Southwest MCI Daily Operating Schedule.docx` | The day's flights |
| `Southwest_MCI_Disruption_Recovery_Dataset.xlsx` | Aircraft, crews, passengers, later capacity, reserves and hotels |
| `Soutwest flights - tiers.xlsx` | Station tiers |

[`scripts/import_seed.py`](scripts/import_seed.py) turns these files into JSON in `data/seed/`. The app reads that JSON and the agent specification, not the original files. Where the files disagree about A31, the readings are kept side by side.

### The process

The project was built by **vibecoding**: working with Claude Code in a loop of prompting, letting it read files and run tools, checking the result, and repeating.

1. **Understand the case.** We read the course keynote day by day, from the normal Tuesday morning to the Wednesday 12:20 ground stop, along with the schedule, the disruption workbook and the tier sheet.
2. **Design the agent system.** We wrote the agent specification: global rules, who may block what, autonomy levels, conflict resolution, behavior when parts fail, and A31 as a test scenario rather than a special case in the code.
3. **Plan before coding.** We documented a first slice and its architecture. Every number had to trace back to a source file, and no language model would invent operational facts.
4. **Import the data** into versioned JSON.
5. **Build in small steps.** A role-based backoffice, then login, roles and agent controls, plain-language alerts, the flight board and the PDF incident report.
6. **Review and fix.** A review of the running app led to fixes for the scenario clock, departure counts, maintenance blocks, low-confidence explanations and read-only wording.
7. **Redesign.** We wrote a [redesign brief](docs/REDESIGN_BRIEF.md) and a [Claude Design prompt](docs/CLAUDE_DESIGN_PROMPT.md), then applied the designs where they made the interface calmer and clearer.
8. **Verify.** Automated tests plus checks in the running app.

### Documents

| Document | What it is |
|---|---|
| [`docs/DESIGN.md`](docs/DESIGN.md) | Design system: tokens and rules |
| [`docs/REDESIGN_BRIEF.md`](docs/REDESIGN_BRIEF.md) | Reasoning behind the role-based redesign |
| [`docs/CLAUDE_DESIGN_PROMPT.md`](docs/CLAUDE_DESIGN_PROMPT.md) | Prompt written for the redesign |
| [`docs/PITCH_DECK_PLAN.md`](docs/PITCH_DECK_PLAN.md) | Slide outline, written before the redesign |
| [`docs/A31-ground-stop-plan.md`](docs/A31-ground-stop-plan.md) | Historical: plan for the first slice |
| [`docs/INITIAL_ARCHITECTURE.md`](docs/INITIAL_ARCHITECTURE.md) | Historical: five-agent version, before login and the database |

## Project structure

```text
app/                  pages, server actions, report download
components/           shared interface parts
lib/comparison.ts     groups options into the comparison table
lib/engine/           agent catalog, settings and locks, one module per agent, orchestration (pure code)
lib/server/           SQLite, permissions, sessions, business rules, department figures, reports
tests/                engine, comparison, department figures, permissions, sessions, audit log, reports
data/seed/            imported source data
docs/                 design, redesign and planning documents
scripts/              source-data importer
disruption_agent_system_v2.json   agent specification (source of truth)
regulatory_rules_v1.json          regulatory rules (not yet evaluated by the engine)
```

## Limitations

- The agents are rule-based code. No language model makes operational claims, by design.
- There is one scenario, built on the 12:20 readings. Fuel and flight states do not change as the clock runs.
- Flight times to alternate airports and arrival times are exercise assumptions.
- `regulatory_rules_v1.json` is not yet evaluated by the engine, so legal compliance is not confirmed.
- The Wednesday 18:00 scenario, recovering from a hub that is down, is out of scope.
- The integrations are simulation adapters, not real airline systems.
- It is a local prototype. It is not hardened for hosting on the internet.
- There are no automated browser tests and no continuous integration.
