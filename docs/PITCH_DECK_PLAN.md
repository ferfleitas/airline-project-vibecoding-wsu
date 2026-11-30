# Pitch deck plan

An 11-slide deck that presents the problem, the central idea, how the solution helps, the tools and the process. It uses the same look as the PDF incident report (`lib/server/report-pdf.ts`).

Deck link (filled, 11 slides with speaker notes): https://claude.ai/artifact/V1ZayDWH5RhXiWkZKka6sf

## Look (taken from the PDF report)

| Element | Value |
|---|---|
| Background | White, with `#F3F5FB` (tint) as the second tone |
| Text | Ink `#0B1230`; labels muted `#5A607A` |
| Accent | Blue `#304CB2`: block headings with a `#D9DDEA` hairline underneath, dash bullets |
| Chips | White uppercase pills: Critical `#B5122A`, High / Open `#7A5200`, Done `#0A7A1F`, Medium `#304CB2` |
| Tables | Tinted header row, hairline between rows |
| Font | Helvetica / Arial, bold for headings |
| Footer | "Ops Console \| Synthetic exercise data. Agents are simulated and only recommend; people decide." with the page number on the right |
| Accent slide | One full-blue slide for the central idea |

## Slides

1. **Cover.** Chips: CLASS EXERCISE and AGENTIC AI. Title: Ops Console. Subtitle: an agentic AI decision desk for the MCI ground stop.
2. **The problem.** Wednesday 12:20: the FAA turns the MCI ground delay into a ground stop. Big numbers: 67 departures, about 8,600 connecting passengers, a storm window from 11:00 to 19:00. The storms come in several waves, so nobody knows when the airport reopens.
3. **Flight A31: hold or divert?** Shown as an incident card in the PDF's style (chips CRITICAL, TEST CASE, OPEN). It has 158 passengers (42 connecting, 3 in wheelchairs), 4 h 20 min of crew duty left and about 55 minutes of fuel. The options:
   - Hold, which only works if the stop lifts before the fuel runs out.
   - Divert nearby, to STL, OMA, DSM, ICT or TUL. These are closer but weaker on staff, gates and hotels.
   - Divert to a strong station: DEN, DAL, MDW or BWI. This protects the network but uses more fuel and crew time.

   The diversion stays a human decision.
4. **People are the bottleneck.** Each department holds one piece: weather, crew, maintenance, customers, logistics, network. They collect it by hand from spreadsheets and phone calls while the fuel clock runs down. The COO's directive: "Safety first." In 30 minutes, say what is known, what is unknown, what is urgent, what can wait, and which decisions stay human.
5. **The facts disagree.** A table of how the sources describe A31:
   - Aircraft type: 737-800 in the schedule, 737 MAX 8 in the workbook.
   - Location: airborne from DEN on the keynote card, at MCI in the workbook.
   - Fuel: about 55 minutes on the keynote card, 62% in the workbook.
6. **Central idea (blue slide).** "Agents recommend. People decide."
7. **How it works.** The flow runs: data sources → 11 department agents → hard-block check (Safety, Legal, Maintenance, Crew) → the orchestrator ranks the options (Safety > Legality > Vulnerable passengers > Network > Cost) → a person accepts, rejects or escalates → audit log and PDF report.
8. **How it helps.** A before/after table:
   - Facts by phone → agents report with confidence.
   - Conflicts hidden → conflicts shown side by side.
   - Unsafe options found late → automatic hard blocks.
   - Unclear owner → owner plus escalation to the COO.
   - Stale data unnoticed → the agent shows as degraded.
   - Decisions forgotten → a PDF incident report.
9. **Tools used.** Claude Code, Next.js 15 and React 19, TypeScript, Tailwind CSS, SQLite (`node:sqlite`), PDFKit, Vitest, Python 3, Git and GitHub.
10. **The process (vibecoding with Claude Code).** The loop: prompt → Claude reads files and runs tools → we check the result → repeat. Six steps:
    1. Understand the case.
    2. Design the agent system.
    3. Plan before coding.
    4. Import the data.
    5. Build in small steps through pull requests.
    6. Verify with tests and in the running app.
11. **Where it stands.** 12 agents (11 departments plus the orchestrator), 47 automated tests and 13 pages. Next steps: the hub-down scenario (Wednesday 18:00) and evaluating the regulatory rules in the engine. End with Questions.

## Rules

- No airline logos or branding.
- No invented quotes or numbers. Every figure comes from the source files.
- Speaker notes on every slide.
