import { check, type Contribution } from "../context";
import type { Check } from "../types";
import type { A31Choice } from "./operations";

export function weatherA31(choice: A31Choice): Check {
  if (choice.kind === "hold") {
    return check("weather_atc_feed", "risk", "Reopening unknown (scenarios from 2 h to 36 h). Hold only if a person confirms reopening within fuel.");
  }
  if (choice.kind === "continue") return check("weather_atc_feed", "risk", "Ground stop in effect and reopening unknown.");
  return check("weather_atc_feed", "unknown", `No weather report for ${choice.field.code} in the sources.`);
}

/** Event producer: publishes events and scenarios, never recommendations. */
export function buildWeather(): Contribution {
  const everyone = ["coo", "operations", "crew", "maintenance", "safety", "legal", "customer", "finance", "weather", "logistics", "network", "comms"] as const;
  return {
    issues: [
      {
        id: "iss-ground-stop",
        severity: "critical",
        priority: "P1",
        title: "Ground stop at MCI since 12:20",
        detail: "No departures toward MCI. Reopening unknown: scenarios of 2 h, 12–24 h and 24–36 h. Impact window 11:00–19:00.",
        agentId: "weather_atc_feed",
        suggestion: "Plan for each reopening scenario.",
        visibleTo: [...everyone],
        decisionId: null,
      },
    ],
    activity: [
      {
        id: "act-ground-stop",
        agentId: "weather_atc_feed",
        action: "publish_event (e.g. MCI_GROUND_STOP)",
        at: "12:20",
        description: "Published the MCI ground stop event.",
        reversible: true,
        visibleTo: [...everyone],
      },
      {
        id: "act-scenarios",
        agentId: "weather_atc_feed",
        action: "publish_reopening_scenarios",
        at: "12:20",
        description: "Published reopening scenarios: 2 h, 12–24 h, 24–36 h.",
        reversible: true,
        visibleTo: [...everyone],
      },
    ],
  };
}
