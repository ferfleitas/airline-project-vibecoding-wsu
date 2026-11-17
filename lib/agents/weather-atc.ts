import type { AgentReport } from "@/lib/contract";
import { seatContract } from "@/lib/regulatory-engine";
import type { DeskSeed } from "@/lib/seed-types";

export function weatherAtc(seed: DeskSeed): AgentReport {
  const card = seed.a31.keynoteCard;
  const seat = seatContract("weather-atc");
  return {
    identity: {
      id: "weather-atc",
      name: "Weather / ATC",
      role: "Event producer",
    },
    inputs: ["Keynote Wednesday 12:20 card", "Earlier beats for the 11:00–19:00 window", "Wednesday 18:00 beat as locked context"],
    rules: [
      `Cites ${seat.ruleIds.join(", ")}.`,
      "Publish the ground stop and the reopening pictures with uncertainty.",
      "Do not recommend hold, continue, or divert.",
      "Do not declare the airport closed unless the airport operator or the FAA has said so.",
    ],
    finding: `Publishes MCI_GROUND_STOP at Wednesday 12:20. Reopening scenarios, with no probabilities attached: lift time unknown, 12–24 hours, and 24–36 hours. Earlier beats put the impact window at ${card.impactWindow}. The locked Wednesday 18:00 beat allows a later disruption on the order of ${card.laterDisruption}. At 10:00 the social report said the airport was closing. The airport had not said that.`,
    evidence: [
      {
        source: "Keynote",
        ref: "Wednesday 12:20",
        statement: "The FAA converts the ground delay program into an MCI ground stop. No Southwest aircraft may depart toward MCI.",
      },
      {
        source: "Keynote",
        ref: "Wednesday 10:00",
        statement: "Social media says the airport is closing. The airport has not closed.",
      },
      {
        source: "Keynote",
        ref: "Wednesday 18:00, locked",
        statement: `Possible further disruption ${card.laterDisruption}. Hub-down recovery is the next scenario.`,
      },
    ],
    recommendation: "Publishes the ground stop and three uncertain reopening pictures. Does not vote for a hold or a divert. Does not call the airport closed.",
    authority: seat.authority,
    humanCounterpart: "OCC meteorology desk",
    unknowns: [
      "The minute the ground stop lifts",
      "Whether a gap between storm cells opens a usable window",
    ],
    mapLine: `Publishes the ground stop. Reopening unknown (${card.impactWindow}, later possibly ${card.laterDisruption}). Does not recommend an option.`,
  };
}
