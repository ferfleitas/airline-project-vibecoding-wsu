# Claude Design prompt

Paste everything inside the block into Claude Design. Attach screenshots of the current app if you want it to compare. Use the follow-up prompts one at a time after the first result.

## Main prompt

```text
Redesign "Ops Console", a web backoffice where an airline handles a storm disruption with AI agents. It is a class exercise with synthetic data.

CORE IDEA
"Agents recommend. People decide." One incident, seen differently by each role, and every screen leads to a human decision. This is an internal decision-support tool, not an airline website and not a generic analytics dashboard.

SITUATION
Wednesday 12:20 CDT. Kansas City (MCI) is under a ground stop and nobody knows when it reopens (scenarios: 2 h, 12–24 h, 24–36 h). Flight A31 is in the air with 158 passengers (42 connecting, 3 wheelchair), about 55 minutes of fuel and 4:20 of crew duty left. It must be decided by about 12:43.

ROLES
- Admin / COO: sees everything, decides the biggest items, releases blocks, configures the system.
- Department manager: sees and decides only their department's work, and can escalate to the COO.
- Viewer: same as a manager, read-only.
There are 12 departments including COO, with exactly ONE agent each. One of them is the orchestrator, which ranks options. Priority order: Safety > Legality > Vulnerable passengers > Network recovery > Cost. Safety, Legal, Maintenance and Crew agents can hard-block an option.

NAVIGATION
Admin: Overview, Decisions, Flights, Alerts, Departments, Report; then System: Connections, Alert rules, Users and access, Audit log, Settings.
Department: Home, Following, Alerts, My agent, Report, Settings.
Show the active incident and the scenario clock persistently in the top bar, with a "Simulation" label.

SCREENS, IN PRIORITY ORDER

1. A31 decision (the most important screen)
Top: title, deadline with countdown, who decides, status.
Recommendation: "Divert to OMA (Omaha)", confidence 0.35, below the 0.70 threshold. Label it "Recommended, low confidence", never "Best".
Next to it, "What we don't know": Legal (regulatory tables not loaded), Weather (no report for OMA), Maintenance (no data for the station), Customer Service (no hotel or later-flight inventory), Airport Logistics (no gate, fuel or staff data).
Then a comparison table: options as columns, agent checks as rows, each cell OK, Risk, Unknown or Not viable, with icon AND word. Make differences between options stand out. Click a cell to read the agent's note.

Fuel margin in minutes (flight time):
OMA 23 (32), ICT 19 (36), DSM 15 (40), TUL 11 (44), STL 5 (50), Hold 35, Continue to MCI 55 (landing depends on clearance).

Checks, in this order: Dispatch, Crew, Safety, Legal, Weather, Maintenance, Customer, Logistics, Finance
Hold: Risk, OK, Risk, Unknown, Risk, OK, Risk, OK, Unknown
Continue to MCI: Unknown, OK, Unknown, Unknown, Risk, OK, Risk, Unknown, OK
OMA, ICT, DSM and TUL (identical): OK, OK, OK, Unknown, Unknown, Unknown, Unknown, Unknown, OK
STL: Risk, OK, Risk, Unknown, Unknown, Unknown, Unknown, Unknown, OK

Because four options have identical checks, show clearly that they differ only in fuel margin and flight time.
Blocked, collapsed by default: MDW (fuel -20), DAL (-25), DEN (-40), BWI (-75), reason "not enough fuel". Only the admin sees "Release block", which requires a written reason.
Add a bar chart of fuel margin per option with a zero line.
Also include: conflicting sources shown side by side (location: airborne from DEN vs at MCI; load: 158 vs 123 passengers; aircraft: 737-800 vs 737 MAX 8; fuel: about 55 min vs 62%), and assumptions (flight times are assumed).
Bottom bar: comment, Accept selected option, Reject, Escalate (managers only). Accept opens a confirmation step that restates the choice, the unknowns and that it cannot be reopened.

2. Admin overview
Question: "What is happening, and what needs me?"
Order: A31 with countdown; the other COO decisions (hotel shortfall of 1,128 rooms; consolidate 1 low-priority flight); then department health for all 12 (status, open decisions, alerts) as a compact grid linking to each department; then network figures: 9,017 booked passengers, 2,206 connecting, 7,096 not covered by later capacity, hotel rooms 207 available of 1,335 needed; flights: 20 arrived, 9 in the air, 26 held, 1 needs a decision, 11 later.
14 open suggestions and 31 alerts exist. Do not list them all here.

3. Department home: one shared layout, different mission
Layout: department question, "Needs your decision" queue, one mission panel, my agent's status, alerts, a "Following" list, recent activity. Most queues have only 1 item, so design for 0 to 3, not for a long table.
Show these three:
- Finance, "What will this cost?": 1 decision (hotel exposure above the $100,000 alert threshold, recommendation: send the cost range to the COO first, confidence 0.85). Panel: hotel cost range $122,952–$179,352 against the threshold. 3 alerts.
- Crew Scheduling, "Can this crew legally continue?": 1 decision (assign reserve R01, because crew C31 would be out of base after a diversion, confidence 0.75). Panel: C31 legality risk HIGH, duty 4:20 in one source vs 6.0 h pilots and 3.3 h flight attendants in another; 13 high-risk crews. 5 alerts.
- Weather / ATC, "What could happen?": never decides. Empty queue designed on purpose. Panel: ground stop event and the three reopening scenarios. 1 alert.

Other departments, same layout:
Operations, "What do we do next?": 26 held departures, delay or pre-cancel.
Maintenance, "Which aircraft cannot fly again?": 6 blocked from next departure (A02, A15, A20, A21, A23, A25), 6 on watch.
Safety, "What is unsafe or blocked?": terminal crowding.
Legal, "Where is the exposure?": passenger rights.
Customer Service, "Who needs help?": 2 decisions, A31 passengers, 4 hotel rooms to hold.
Airport Logistics, "Where can we operate and house people?": shuttles, 102 rooms at 4 nearby hotels.
Network Planning, "How do we protect tomorrow?": 48 Tier 1 flights, ferry plans.
Communications, "Who must be told?": a draft message awaiting approval: "Departures to Kansas City (MCI) are on hold. We do not yet know when they will resume."

4. Agent page (one reusable layout)
Name, status (Online, Degraded, Offline, Disabled), for each action whether the agent runs it alone, only recommends it, or leaves it to a person, connected apps with data age, its current recommendations, recent activity. Admin only: turn on or off, thresholds (a reason is required for source values), simulate an outage. All connections are simulated. Example: Finance Agent, apps "Simulated cost catalog" and "Simulated spend ledger".

5. Alerts
Levels: Emergency, Urgent, Important, For information. Group by level, then department. Show response deadline, "not answered in time", acknowledge. Make 31 alerts feel manageable.

6. Flights
Filterable table of 67 flights with state and a "Next departure blocked" flag.

STATES TO DESIGN
Offline agent (its checks become Unknown and options may be blocked); degraded agent with stale data; orchestrator offline (no ranking); blocked option and released block; escalated (admin only can decide); needs re-review because inputs changed; deadline passed ("fuel figures are the 12:20 reading, check with the dispatcher"); accepted and rejected; read-only viewer; empty list; success and error messages.

VISUAL DIRECTION
A clean SaaS admin shell combined with the density of an operations room. Calm, serious, quick to scan.
- Light and dark themes. Starting palette: ink #0B1230, blue #304CB2, surface #F3F5FB, hairline #D9DDEA, critical #B5122A, caution #7A5200, success #0A7A1F. You may refine it.
- Color carries meaning only: red for blocked or emergency, amber for risk or low confidence, grey for unknown, green for OK. Unknown must never look like OK.
- Inter, tabular numbers for times and figures.
- Hairline borders, little or no shadow, compact cards. Large numbers only where they change a decision.
- Neutral "Ops Console" identity. No airline names, logos, hearts or brand marks.

ACCESSIBILITY AND RESPONSIVE
WCAG AA contrast, never color alone, visible focus, keyboard use. Desktop first (1440 wide), also a 390 wide phone version of the decision screen and department home, where the comparison becomes stacked cards.

DO NOT
- Invent figures, costs, agents or metrics. If data is missing, show "Unknown" or "Not estimated".
- Add chat with agents, performance statistics, trend lines or time-period filters.
- Use codes such as P0 in the interface.
- Let anything look automatic: every consequential action is a person's.
- Add decorative charts, gradients or illustrations.

DELIVERABLES
Start with screens 1, 2 and 3 (Finance version) as clickable designs in light theme, plus a small component sheet (status badges, verdict cells, decision card, countdown, alert row, buttons). Explain your main layout choices briefly. We will iterate on the rest.
```

## Follow-up prompts

1. `Show the A31 decision screen in two other layouts: one focused on speed (decide in under a minute) and one focused on comparison. Say which you recommend and why.`
2. `Apply the department home layout to Crew Scheduling and Weather / ATC. Keep the structure and change only the mission panel and the queue.`
3. `Design the states: crew agent offline, needs re-review, escalated, deadline passed, read-only viewer, and the accept confirmation.`
4. `Add dark theme and the 390 wide phone versions.`
5. `Review your design as a duty officer with 20 minutes left. What is slow, unclear or risky? Fix the three biggest problems.`
6. `Prepare a handoff for a Next.js, React and Tailwind app: color and type tokens as CSS variables, a component list with variants and states, and spacing rules.`
