# A31 MCI Ground Stop Prototype

Review plan for the first slice. This note describes the decision room to build. It does not implement it.

The question, from the Southwest agentic-AI process plan, is: **what should happen to flight A31 during the MCI ground stop?** Diversion stays human-only. Agents recommend and explain tradeoffs. They do not move the airplane.

The 12:20 scenario snapshot is the keynote card. The workbook and the daily schedule are planning context. A “what we know / what we don’t know” panel is part of the decision, matching the COO’s 30-minute directive.

Data in the source files is synthetic classroom data. It is not Southwest operational data.

## Purpose

One operations desk, not the full airline.

At Wednesday 12:20 the FAA has converted the MCI ground delay program into an MCI ground stop. No Southwest aircraft may depart toward MCI. Aircraft already airborne must hold, continue, or divert. A31 is the live case.

The desk prepares a hold-or-divert choice and hands it to a human. After the human picks, the desk states the new problems that choice creates and what it does not solve. No booking, no message send, no schedule rewrite.

## Stack and constraints

- Next.js, TypeScript, Tailwind, and shadcn/ui.
- The desk serves on port **3847**.
- No database.
- No login.
- No live FAA feed and no live weather feed.
- No required API key.
- Specialist “agents” are deterministic TypeScript modules that follow the course agent contract. Every number traces to a source file.
- An LLM narrator is deferred on purpose. The process plan lists hallucinated operational facts as a failure mode.

## What each source is for

Four files feed the desk. The app, when built, would import them once into versioned JSON and then read JSON only. This plan records the figures already taken from those files. Conflicting A31 fields stay side by side. They are not merged into one “true” A31.

Calendar labels are not the same across files, and this plan does not reconcile them:

- Keynote decision beat: **DAY 2 — 12:20 WED.**
- Daily schedule header: **Tuesday, October 6, 2026**, operating window 5:45 AM–10:10 PM CDT.
- Workbook: **October 6, 2026**. Times are Central unless a local time is stated.

### Keynote

Sets the clock and the live A31 card. Only 12:20 is computed. Earlier beats and the Wednesday 18:00 beat stay on the clock as context.

**Wednesday 12:20 card (the scenario snapshot):**

- Operational status: grounded. FAA ground stop at MCI.
- A31 is airborne from DEN.
- 158 passengers.
- 42 connecting passengers.
- 3 wheelchair passengers.
- Crew duty remaining: 4:20.
- Fuel: about 55 minutes of hold/diversion flexibility.
- Airborne aircraft must hold, continue, or divert.
- Nearby alternates named in the keynote: STL, OMA, DSM, ICT, TUL. The keynote says they are not equivalent in Southwest staffing, gates, maintenance, passenger handling, hotel capacity, or onward connectivity.
- Stronger Southwest stations named in the keynote, farther away: DEN, DAL, MDW, BWI.
- The keynote’s question: divert to the closest airport, or to the one that best protects the network?

Clock beats, status only except 12:20:

| Beat | Status on the clock | What the keynote adds |
| --- | --- | --- |
| Tuesday 08:00 | Normal | Partly cloudy, 74°F. 67 departures, 67 arrivals, about 15,000 passengers, 65 rotations touching MCI, 11 aircraft overnight. Forecast mentions storms sometime 11:00–19:00 Wednesday. No operational change recommended. |
| Tuesday 18:00 | Normal, forecast firming | About 16 hours before expected weather. Forecast confidence rises from 50% to 70%. Severe storms expected about 11:00–19:00 Wednesday. Airport closure possible, not yet expected. Same 67/67 bank. |
| Wednesday 07:00 | Normal | About 4 hours before expected weather. Impact window 11:00–19:00. Probability of significant airport impact: 90%. Multiple storm waves, so reopening windows are uncertain. 67 Southwest departures, about 7,400 departing passengers, 14 flights before 9:00 AM, 53 after 9:00 AM. |
| Wednesday 09:00 | Normal | About 2 hours out. Cells about 170 miles west. Departure completion 96%. ATC warns arrival rates could fall around 10:00. About 8,600 Southwest passengers connect through MCI between 11:00 and 19:00. Another 17,000 originate or terminate at MCI in that window. |
| Wednesday 10:00 | Weather alert | Storms about 25 miles west. Average inbound delay 38 minutes and increasing. 53 Southwest departures still ahead, 21 planes on site, 8,215 departing passengers, 6 inbound flights inside the hour. Social media says the airport is closing. The airport has not closed. |
| Wednesday 11:15 | Ground delay | FAA ground delay program for MCI. Average inbound delay 47 minutes. Potential increase 90–120 minutes. |
| Wednesday 12:20 | Ground stop | Decision opens. A31 card above. |
| Wednesday 12:30 | Disruption directive | Not a second computed scenario. COO: safety first; 30 minutes to say what is known, what is unknown, what is immediate, what can wait, and which choices stay human. |
| Wednesday 18:00 | Locked | Hub-down recovery is the next scenario, not this prototype. Possible further disruption 12–24 hours; worst credible case 24–36 hours. The plan’s weather line “later possibly 12–36 hours” comes from this beat. |

### Daily schedule

The 67-flight MCI departure bank, 05:45–22:10. Columns used: departure time, destination, aircraft, booked passengers, crew id, the aircraft’s next destination, and priority P1–P4.

P1 means protect if feasible. It does not mean “never cancel.” From the schedule’s own definitions:

- **P1 — Network critical.** Protect if operationally feasible. High passenger impact, important aircraft positioning, limited alternatives, international complications, or significant downstream consequences.
- **P2 — High value.** Strong load and/or an important downstream rotation, with viable recovery alternatives.
- **P3 — Recoverable.** Multiple frequencies, nearby alternatives, lower passenger impact, or easier aircraft and crew recovery.
- **P4 — Consolidation candidate.** Lower load and/or a short-haul with alternatives. First flights to examine for consolidation or cancellation.

The schedule says a crew package in this exercise is 2 pilots + 4 flight attendants, and that the crew should not be assumed to stay with the airplane all day. Passenger loads are booked passengers, not aircraft capacity.

**A31 schedule row (row 31):**

| Field | Value |
| --- | --- |
| Depart | 12:35 |
| Destination | DEN |
| Aircraft | 737-800 A31 |
| Booked passengers | 158 |
| Crew | C31 |
| Aircraft’s next destination | SLC |
| Priority | P1 |

So the schedule’s A31 is the 12:35 MCI–DEN departure, a 737-800, 158 passengers, crew C31, next stop SLC, priority P1.

### Disruption workbook

Station context for the same simulation day: aircraft maintenance, crew legality, passenger recovery, later-flight seats, reserve resources, and hotels. The workbook’s own read-me says the aircraft IDs, crew IDs, passenger attributes, maintenance constraints, rotations, capacities, and hotel inventory are simulated for education.

Priority in the workbook is guidance, not an instruction. The same P1–P4 scale is used. The stated core tension: protecting one MCI flight may worsen aircraft positioning, crew legality, passenger recovery, maintenance, or tomorrow morning’s network.

**Aircraft row A31:**

| Field | Value |
| --- | --- |
| Type | 737 MAX 8 |
| Current location | MCI |
| Fuel | 62% |
| Maintenance deadline | 10/09 11:15 |
| Maintenance status | Routine |
| Next legs | DEN, SLC, MDW, LAS |
| Recovery priority | P1 |

Maintenance is routine until October 9 at 11:15, so A31 does not need MCI tonight for maintenance.

Twelve aircraft are maintenance-critical. Deadlines on October 6, the simulation date in this workbook:

| Aircraft | Type | Deadline | Recovery priority |
| --- | --- | --- | --- |
| A02 | 737-700 | 10/06 16:00 | P3 |
| A15 | 737-700 | 10/06 19:15 | P1 |
| A20 | 737-800 | 10/06 20:30 | P1 |
| A21 | 737-700 | 10/06 20:45 | P3 |
| A23 | 737 MAX 8 | 10/06 21:15 | P2 |
| A25 | 737 MAX 8 | 10/06 21:45 | P1 |

The other six maintenance-critical deadlines fall on October 7 (A37, A38, A39, A41, A50, A62). A diversion of A31 must not be treated as the station’s only maintenance problem.

**Crew row C31:**

| Field | Value |
| --- | --- |
| Pilots | P31A / P31B |
| Flight attendants | FA31A-D |
| Crew base | MCI |
| Current location | MCI |
| Pilot duty hours remaining | 6.0 |
| Flight attendant duty hours remaining | 3.3 |
| Minimum rest hours | 7 |
| Hotel needed if cancelled | No |
| Legality risk | HIGH |
| Deadhead planned | No |

“Hotel needed if cancelled: No” is the workbook flag for a cancellation. It is not a hotel plan for an STL diversion. The hotel sheet has no STL row.

**Passenger row F31** (this row’s own departure clock is 13:15, not the schedule’s 12:35):

| Field | Value |
| --- | --- |
| Departure | 13:15 |
| Destination | DEN |
| Aircraft | A31 |
| Crew | C31 |
| Booked passengers | 123 |
| Connecting passengers | 23 |
| Unaccompanied minors | 0 |
| Wheelchair / service | 2 |
| International passengers | 2 |
| Hotel rooms estimated | 4 |
| Seats on later flights | 49 |
| Passengers not covered by later capacity | 74 |
| Operational priority | P2 |

**Later MCI–DEN seats** (Later Flight Capacity sheet, destination DEN):

| Field | Value |
| --- | --- |
| Scheduled MCI flights | 9 |
| Later flights remaining | 8 |
| Total open seats later | 152 |
| Next later departure | 15:45 |
| Connection alternative | DAL connection |
| Recovery capacity | Good |

Those 152 seats do not help passengers who are already back in Denver.

**Dashboard totals used on screen:**

| Dashboard line | Value |
| --- | --- |
| Total booked passengers | 9,017 |
| Connecting passengers | 2,206 |
| Unaccompanied minors | 69 |
| Wheelchair / service requests | 291 |
| Estimated hotel rooms required | 1,335 |
| Hotel rooms currently available | 207 |
| Hotel room shortfall / surplus | −1,128 |
| Passengers not covered by later capacity | 7,096 |
| High-risk crews | 13 |
| Aircraft maintenance critical | 12 |
| Available / on-call reserve resources | 10 |

The hotel sheet has 7 hotels. Available rooms sum to the dashboard’s 207 (28, 25, 21, 35, 29, 41, 28). All seven are MCI-area properties. None is an STL hotel.

The reserve sheet lists 12 resources, R01–R12. The dashboard’s 10 is the available/on-call count. Two of the twelve are marked “Assigned after trigger,” so the sheet count and the dashboard count are both kept.

C31 is one of the 13 high-risk crews.

### Tiers sheet

Classifies stations. The Tier 1 row in the file is labeled “High frequency network routes” and “5–7 flights daily.” The cell text is:

**DEN, MDM, DAL, HOU, BWI, STL, PhX, LAS**

The plan treats that row as these stations:

| Cell text | Station the plan uses |
| --- | --- |
| DEN | DEN |
| MDM | MDW |
| DAL | DAL |
| HOU | HOU |
| BWI | BWI |
| STL | STL |
| PhX | PHX |
| LAS | LAS |

MDM and PhX stay visible as the spellings in the sheet. They are not silently rewritten.

STL is the only nearby alternate from the keynote that this Tier 1 row also contains. OMA, DSM, ICT, and TUL are not listed on the tiers sheet.

Other rows, recorded as written and not renamed by this plan:

- Tier 2 (“1–2 flights a day”): LAX, BOX, LGA, SEA, MIA.
- Tier 3 (“Limited Seasonal / International and leisure routes”): CUN, SJD, PVR, MBJ, PUJ.

The plan does not treat BOX as another station code. Only MDM and PhX are mapped, and only as shown above.

## Conflicts the desk must show

Do not merge these into one true A31. Label each figure with its source.

| Topic | Sources, kept apart |
| --- | --- |
| Location | Keynote: airborne DEN toward MCI. Workbook aircraft row: A31 is at MCI. Schedule: departs MCI for DEN at 12:35. |
| Load | 158 on the keynote and on the schedule, versus 123 booked on passenger row F31. |
| Connections | 42 on the keynote versus 23 on F31. |
| Wheelchairs | 3 on the keynote versus 2 on F31. |
| Duty | Keynote 4:20 remaining, versus crew C31 pilot 6.0 h and flight attendant 3.3 h. Legality HIGH. Minimum rest 7 h. Base MCI. |
| Aircraft type | Schedule: 737-800. Workbook: 737 MAX 8. |
| Maintenance | Routine until October 9 at 11:15. A31 does not need MCI tonight for maintenance. Workbook next legs: DEN, SLC, MDW, LAS. |
| Priority | P1 on the schedule and on the aircraft row. P2 on passenger row F31. |
| Fuel | Keynote: 55 minutes of flexibility. Workbook: 62%. Those are not the same unit. |
| Departure clock | Schedule row: 12:35. Passenger row F31: 13:15. Both stay labeled. |

The 12:20 keynote card is the scenario snapshot. The workbook and the schedule are planning context, not a correction pass that overwrites the card.

## Reachability and the DEN toggle

Reachability is not in the files. The implementation adds a small alternate-airport table in code. Every field in that table is marked as an exercise assumption: a public rough flying time, plus the keynote’s qualitative station strength (staffing, gates, maintenance, connections). This plan does not invent those flying times.

Default position assumption: A31 is in the arrival phase, so only the nearby fields fit inside the keynote’s 55 minutes. Nearby fields from the keynote: STL, OMA, DSM, ICT, TUL.

A visible toggle, **“Return to DEN still legal,”** unlocks the network option. The desk never pretends DEN, DAL, MDW, or BWI are reachable by default.

## Decision the orchestrator prepares

Three options, always, with the disagreeing agent attached.

### Hold or continue to MCI

Weather/ATC agent. The ground stop is in effect and reopening is unknown. Impact window on the earlier beats is 11:00–19:00. The Wednesday 18:00 beat, still locked as context, allows a later disruption on the order of 12–36 hours. Not recommended unless a human asserts the stop will lift inside remaining fuel.

### Divert to STL

The default reachable recommendation. STL is the only nearby field that the tiers file marks Tier 1 (the cell text is STL; no spelling caveat).

- Passenger agent flags 3 wheelchairs on the keynote card and unknown station assistance. The conflicting F31 count of 2 stays visible. It is not substituted for the keynote figure.
- Crew agent flags HIGH legality and a 7-hour rest, with no STL hotel row in the workbook.
- Aircraft agent flags the broken DEN–SLC–MDW–LAS rotation from the workbook.

### Return to DEN

Shown only when the toggle says the return is still legal. Best place to keep a P1 aircraft and rebook 158 people. Crew base is MCI, so the same choice strands the crew away from base. Later MCI–DEN seats (workbook: 152 open, recovery “Good”) do not help passengers who are already back in Denver.

### Maintenance does not vote for MCI

A31 is routine. The maintenance agent warns that 12 other aircraft are maintenance-critical today, including the October 6 deadlines listed above, so this diversion must not be treated as the station’s only problem.

After the human picks an option, a consequence strip states the new problems that choice creates, and what it does not solve: the hotel shortfall (207 rooms against 1,335 needed, shortfall 1,128), the other illegal crews, and the maintenance-critical tails. No booking, no message send, no schedule rewrite.

## Autonomy

Shown as badges.

| Role | Badge | Meaning on this desk |
| --- | --- | --- |
| Weather/ATC | A1 | Alert |
| Aircraft | A2 | Recommend |
| Crew | A2 | Recommend |
| Passenger | A2 | Recommend |
| Maintenance | A2 | Recommend |
| Orchestrator | A2 | Options and conflicts |
| Diversion itself | H | Human only |

No agent calls another agent. The orchestrator reads the same snapshot and the five findings, then builds the three options and the conflict list.

## Flow

```mermaid
flowchart TD
  sources[Schedule Tiers Workbook Keynote]
  snap[A31 snapshot and conflicts]
  weather[Weather ATC agent]
  aircraft[Aircraft agent]
  crew[Crew agent]
  pax[Passenger agent]
  mx[Maintenance agent]
  orch[Orchestrator]
  human[Human diversion decision]
  effect[Consequence strip]
  sources --> snap
  snap --> weather
  snap --> aircraft
  snap --> crew
  snap --> pax
  snap --> mx
  weather --> orch
  aircraft --> orch
  crew --> orch
  pax --> orch
  mx --> orch
  orch --> human
  human --> effect
```

## Screen

One page, usable on a phone and on a desktop.

- Scenario clock from the keynote. Beats before 12:20 show status only (normal, forecast, ground delay). 12:20 opens the decision. 18:00 is a locked card: hub-down recovery is the next scenario, not this prototype.
- Five agent cards: finding, evidence with source, recommendation, autonomy.
- Conflict and unknowns list. Include a “what we know / what we don’t know” panel.
- Station rail: hotel 207 versus about 1,335 (shortfall 1,128), 13 high-risk crews, 12 maintenance-critical aircraft, the tier legend (cell text and the station the plan uses), and A31’s downstream legs. Enough to show the choice is not local. Not a 67-flight optimizer.
- Option picker, required human rationale, recorded decision.
- Empty, loading, and “sources failed to load” states. Copy is operational, not placeholder text.
- The DEN-reachability toggle is visible. Return to DEN appears only when the toggle says the return is still legal.

## Repo shape

When this plan is implemented, the slice is expected to look like this:

- `data/seed/` — JSON imported once from the schedule, both workbooks, and the keynote beats. A small import script records the mapping. The app reads JSON only. Conflicting A31 fields stay side by side with sources.
- `data/assumptions/alternates.ts` — reachable-field table. Every field marked assumption.
- `lib/agents/` — one file per agent. Shared contract in `lib/contract.ts`: identity, inputs, rules, finding, recommendation, autonomy, human counterpart, unknowns.
- `lib/orchestrate.ts` — builds the three options and the conflict list. No agent calls another agent.
- `app/page.tsx` and `components/desk/` — the decision room.
- `docs/INITIAL_ARCHITECTURE.md` — v0.1 of the architecture note the process plan asks for: hypothesis, these five agents, autonomy, and what is deliberately not an agent yet.
- `README.md` — what the desk does, that the data is synthetic classroom data, and how to run it.

Agents in this slice:

- Weather/ATC
- Aircraft
- Crew
- Passenger
- Maintenance
- Orchestrator (options and conflicts, not a sixth specialist)

## Out of scope

This slice does not include:

- The other 20–30 agents.
- Mass cancellation.
- Hotel booking.
- Crew reassignment execution.
- Passenger notifications.
- Rumor correction.
- The Wednesday 18:00 network rebuild.
- A live FAA or weather feed, a database, login, or a required API key.
- An LLM narrator.
- Any action that books, sends, or rewrites the schedule after the human decides.
