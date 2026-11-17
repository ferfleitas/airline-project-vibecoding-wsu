# A31 MCI Ground Stop

One decision room for a classroom exercise: what should happen to flight A31 during the MCI ground stop at Wednesday 12:20.

Diversion stays human-only. Five specialist agents and an orchestrator read the schedule, the tiers sheet, the disruption workbook, and the keynote. They surface conflicting facts and hand a hold-or-divert choice to a human. They do not book, send, or rewrite the schedule.

The data is synthetic classroom data. It is not Southwest proprietary data. There is no live FAA feed, no live weather feed, no database, no login, and no API key.

## Run

```bash
npm install
npm run dev
```

The desk serves at [http://localhost:3847](http://localhost:3847).

- `/` is the operations brief: the summary, the agent map, and the conflicts side by side.
- `/desk` is the Wednesday 12:20 decision room.

To rebuild the JSON seed from the source files in the repo root:

```bash
python3 scripts/import_seed.py
```

The app reads `data/seed` only. Conflicting A31 fields stay side by side with their sources.
