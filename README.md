# Ops Console · department backoffice

A backoffice for the MCI ground stop exercise. Each department signs in, sees the status of its agent and connected apps, and accepts, rejects or escalates the agent's suggestions. An administrator controls every agent from one panel.

**Everything is simulated.** The data is synthetic (class exercise). Agents are deterministic code, not AI models. App connections, outages and alert delivery are simulated. No FAA, airline or vendor system is contacted, and no message is sent.

## Run

Needs Node.js 22.13 or newer (the app uses the built-in SQLite).

```bash
npm install
npm run dev        # http://localhost:3847
```

Production: `npm run build && npm start`. Checks: `npm test` and `npm run typecheck`.

Node prints `ExperimentalWarning: SQLite is an experimental feature`. This is expected.

## Demo accounts

Every account uses the password `1234`.

| Username | Department | Level |
|---|---|---|
| `admin` | COO / Admin | Administrator |
| `operations`, `crew`, `maintenance`, `safety`, `legal`, `customer` | Same name | Manager |
| `finance`, `weather`, `logistics`, `network`, `comms` | Same name | Manager |
| `viewer` | Operations | Viewer (read-only) |

## Pages

| Page | Who | What |
|---|---|---|
| `/dashboard` | Departments | Agent status, connected apps, suggestions waiting, problems |
| `/suggestions` | Everyone | Inbox; open one to accept an option, reject or escalate |
| `/status` | Departments | What the agent may do, its apps and recent activity |
| `/alerts` | Everyone | Alerts by priority (P0–P3), acknowledgment, overdue |
| `/report` | Everyone | Department report, downloadable as PDF (every problem with its solution, what is involved and the decision; or one problem at a time) and as Markdown |
| `/settings` | Everyone | Light, dark or device theme; password |
| `/admin` | Admin | Control center: all agents connected to the orchestrator |
| `/admin/agents` | Admin | Per agent: power, thresholds, autonomy, channels, connections, restore defaults |
| `/admin/connections` | Admin | Every app and its status |
| `/admin/alerts` | Admin | Response times, channels, recipients, backup contacts |
| `/admin/users` | Admin | Users, departments, levels, permissions |
| `/admin/audit` | Admin | Append-only audit log with filters |

An administrator can let managers configure their own department's agent (**Users and access → Permissions**).

## Rules

- **Who decides.** Each suggestion belongs to one department. Setting an action to "Person decides" moves it to the COO. Administrators can decide anything.
- **Escalation.** Once escalated, only an administrator can decide.
- **Hard blocks.** An option that fails a safety, legal, crew, maintenance or fuel check is blocked. Only an administrator releases it, with a written reason. The release stops applying if the block changes.
- **Re-review.** If settings or inputs change after an approval, the suggestion shows "Needs re-review".
- **Agent health.** A failed or disabled app takes its agent offline; old data makes it degraded. Offline hard-block agents block the options they check. Stale safety data blocks too. With the orchestrator offline, nothing is ranked.
- **Locks.** Autonomy can only be made stricter than the spec; external actions need a person; regulatory values and priority order are not editable.

## Try it

1. Sign in as `crew`, open the reserve suggestion and escalate it. You can no longer accept it.
2. Sign in as `admin` and accept the A31 suggestion. Then change **Agents → Operations / Dispatch → A31 fuel flexibility** (a reason is required). The suggestion asks for re-review.
3. In **Agents → Crew**, turn on **Simulate an agent outage**. Options that depend on crew duty are blocked.
4. **Control center → Restart scenario** clears decisions and acknowledgments. Settings, users and the audit log stay.

## Structure

```
app/                  pages, server actions, report download
components/           shared interface parts
lib/engine/           agent catalog, settings and locks, one module per agent, orchestration (pure code)
lib/server/           SQLite, permissions, sessions, business rules, report
tests/                engine, locks, permissions, sessions, audit log
data/seed/            imported source data
disruption_agent_system_v2.json   agent specification (source of truth)
regulatory_rules_v1.json          regulatory rules (not yet evaluated by the engine)
```

Data is stored in `data/runtime/backoffice.sqlite` (not versioned). Deleting it, with the app stopped, resets users, settings and history. The older `backoffice-state.json` is no longer read.

## Assumptions

Values that are not in the source files (flight times to alternates, hold and ground times, risk margins) are marked "Assumption" in the agent settings. Conflicting source data about A31 is shown unresolved.

## Limitations

- Demo authentication: known passwords. Change them before sharing the app, which listens on the local network. Not for production.
- Sign-in locks for 15 minutes after 5 failures per username, so someone on the network could lock an account on purpose.
- Legal reports "Unknown" because the engine does not evaluate the regulatory rules yet.
- The Weather agent publishes events and has no suggestions, as the spec requires.
- In-flight and ground operations subagents are listed as planned.
- An agent's time budget and channels are recorded and shown, but nothing is timed or sent.
