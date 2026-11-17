import { aircraft } from "@/lib/agents/aircraft";
import { crew } from "@/lib/agents/crew";
import { maintenance } from "@/lib/agents/maintenance";
import { passenger } from "@/lib/agents/passenger";
import { weatherAtc } from "@/lib/agents/weather-atc";
import type { AgentReport } from "@/lib/contract";
import type { DeskSeed } from "@/lib/seed-types";

/** Runs the five specialists. None of them calls another. */
export function runAgents(seed: DeskSeed): AgentReport[] {
  return [weatherAtc(seed), aircraft(seed), crew(seed), passenger(seed), maintenance(seed)];
}
