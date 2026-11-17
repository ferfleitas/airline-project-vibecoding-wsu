# Initial architecture v0.1

## Hypothesis

A five-agent desk can put the conflicting A31 facts in front of a duty officer faster than one person gathering the schedule, the tiers sheet, the disruption workbook, and the keynote by hand. The agents recommend and explain tradeoffs. The diversion stays with a human, because the choice has safety, crew-legality, and customer consequences, and because the source files do not agree.

The 12:20 keynote card is the scenario snapshot. The workbook and the schedule are planning context. They are not merged into one true A31.

## These five agents

| Agent | Autonomy | Job on A31 |
| --- | --- | --- |
| Weather / ATC | A1 alert | Ground stop is in effect. Reopening is unknown. Does not recommend holding unless a human asserts the stop lifts inside remaining fuel. |
| Aircraft | A2 recommend | Type, location, and the DEN–SLC–MDW–LAS rotation. A31 does not need MCI tonight for maintenance. |
| Crew | A2 recommend | Duty clocks, HIGH legality, 7-hour rest, MCI base, and the missing STL hotel row. |
| Passenger | A2 recommend | Load, connections, and wheelchairs, kept side by side. Station assistance at a divert field is unknown. |
| Maintenance | A2 recommend | Does not vote for MCI. Warns that 12 other aircraft are maintenance-critical, several of them due October 6. |

The orchestrator is A2. It prepares the three options and the conflict list. It does not call the specialists, and it does not divert the flight. The diversion itself is H, human only.

No agent calls another agent. Every number on the desk traces to a seed file or is marked as an exercise assumption. There is no LLM narrator. Hallucinated operational facts are a failure mode this slice refuses.

## What is deliberately not an agent yet

- The other 20–30 agents in a full operations system.
- Mass cancellation.
- Hotel booking.
- Crew reassignment execution.
- Passenger notifications.
- Rumor correction.
- The Wednesday 18:00 network rebuild.
- A live FAA feed or a live weather feed.

Reachability times in `data/assumptions/alternates.ts` are exercise assumptions. DEN, DAL, MDW, and BWI are not treated as reachable unless a human asserts that a return to DEN is still legal. Even then, the desk offers only the DEN return, not the other three strong stations.
