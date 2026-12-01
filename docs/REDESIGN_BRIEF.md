# Redesign brief: role-based operations backoffice

Second pass on the redesign proposal, checked against the data and features the app really has.

**One sentence:** the same incident, seen differently by each role, with every screen leading to a human decision.

## What to keep from the proposal

- The admin sees the whole system; a department sees its own work.
- Each department answers its own question, not the same dashboard with a new label.
- A decision comparison screen. It is the strongest idea, and the engine already produces its data.
- One reusable agent view.
- One question per page.
- A calm, serious look: a clean admin shell with dense operational content.

## What to change

| Proposal | Reality in the app | Change |
|---|---|---|
| Several agents per department | One agent per department, 12 in total | Merge "Departments" and "Agents": a department page includes its agent |
| A "My Decisions" page with 12 items, filters and counters | Most departments decide 1 item. Customer Service decides 2, COO 3, Weather 0 | Put the queue on the department home. Add a "Following" list for decisions it can see but not make |
| Compare STL, OMA, TUL | A31 has 11 options and 9 agent checks | Show the viable options, group the identical ones, fold the blocked ones |
| STL ranked first | OMA is recommended (23 min fuel margin). STL has 5 min and two risks | Use the engine's result |
| "BEST / GOOD / BLOCKED" | Confidence is 0.35 against a 0.70 threshold | "Recommended, low confidence", with the unknowns beside it |
| Talk to agent | Agents are rule-based code, with no language model | Remove |
| Evaluations, response time, trends | No such data, and the scenario is one snapshot | Remove. Chart only what has data |
| Invented dollar amounts | Most costs are "Not estimated" | Show real ranges and say when there is no estimate |
| An "Incidents" section | There is one incident | Show it as persistent context in the header |
| P0, P1 | The app uses Emergency, Urgent, Important, For information | Keep the plain names |
| Orchestrator flow diagram on screen | Good for a presentation, slow to read under pressure | Use the comparison table in the app; keep the diagram for slides |

## What the proposal misses

1. **Time pressure.** A31 must be decided by about 12:43. The deadline belongs at the top of the decision screen and the overview.
2. **Not knowing.** Five of nine checks on the recommended option are unknown. Unknown must look different from OK.
3. **Conflicting sources.** Fuel, location, load, aircraft type and more disagree between files. Show both readings.
4. **Failure states.** Agent offline or degraded, orchestrator offline, blocked option, admin block release, escalated, needs re-review, deadline passed.
5. **Read-only users** and **empty queues**, including Weather, which never decides.
6. **Safety against mistakes.** A confirmation step before accept, since a closed decision cannot be reopened.
7. **Alert overload.** The admin has 31 alerts. Group by level and department, and keep decisions apart from information.

## Information architecture

```text
ADMIN / COO                      DEPARTMENT                VIEWER
  Overview                         Home (queue + mission)    Same as department,
  Decisions                        Following                 with no action controls
  Flights                          Alerts
  Alerts                           My agent
  Departments (12, with agent)     Report
  Report                           Settings
  ─ System
  Connections
  Alert rules
  Users and access
  Audit log
  Settings
```

## Department missions

| Department | Question | Main content from real data |
|---|---|---|
| COO | What is the best overall decision? | 3 decisions, A31 deadline, department health |
| Operations | What do we do next? | 26 held departures, delay or pre-cancel |
| Crew Scheduling | Can this crew legally continue? | C31 HIGH risk, reserve R01, 13 high-risk crews |
| Maintenance | Which aircraft cannot fly again? | 6 blocked, 6 on watch |
| Safety | What is unsafe or blocked? | Terminal crowding, blocked options |
| Legal | Where is the exposure? | Passenger rights, unconfirmed regulatory checks |
| Customer Service | Who needs help? | 158 on A31, 42 connections, 3 wheelchairs |
| Finance | What will this cost? | Hotels $122,952–$179,352 against a $100,000 threshold |
| Airport Logistics | Where can we operate and house people? | 102 rooms at 4 nearby hotels |
| Network Planning | How do we protect tomorrow? | 48 Tier 1 flights, 1 consolidation candidate |
| Weather / ATC | What could happen? | Reopening in 2 h, 12–24 h or 24–36 h; publishes, never decides |
| Communications | Who must be told? | One draft message awaiting approval |

## Charts that have data behind them

- Fuel margin for each A31 option (bars, with zero line and risk margin).
- Hotel rooms needed (1,335) against available (207).
- Hotel cost range against the spend threshold.
- Flights by state: 20 arrived, 9 in the air, 26 held, 1 needs a decision, 11 later.

## Build effort

| Effort | Items |
|---|---|
| Interface only | Navigation, comparison table, department home layouts, confirmation step, alert grouping, countdown |
| Some new logic | Per-department summary panels, incident timeline from activity and audit log, search across flights and aircraft |
| Not recommended | Agent chat, performance metrics, historical trends |

## Open point

The app uses the Southwest name and a heart logo, while the pitch deck plan says "no airline logos or branding". The prompt asks for a neutral "Ops Console" identity.
