import type { Scenario } from "@/lib/mock/types";

/** SIMULATED. Scenario presets for the Mock Scenario Manager. Any field can be changed after applying. */

export type ScenarioPreset = Omit<Scenario, "appliedAt">;

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    presetId: "normal",
    name: "Normal operations",
    flight: "WSU-214",
    severity: "Low",
    weather: "Normal",
    aircraft: "Available",
    crew: "Available",
    passengerImpact: "Low",
    maintenanceIssue: false,
  },
  {
    presetId: "mci-ground-stop",
    name: "MCI ground stop (severe weather)",
    flight: "WSU-214",
    severity: "Critical",
    weather: "Severe",
    aircraft: "Unavailable",
    crew: "Limited",
    passengerImpact: "High",
    maintenanceIssue: true,
  },
  {
    presetId: "crew-shortage",
    name: "Crew shortage",
    flight: "WSU-318",
    severity: "High",
    weather: "Normal",
    aircraft: "Available",
    crew: "Unavailable",
    passengerImpact: "Medium",
    maintenanceIssue: false,
  },
  {
    presetId: "aircraft-swap",
    name: "Aircraft swap (maintenance finding)",
    flight: "WSU-502",
    severity: "High",
    weather: "Marginal",
    aircraft: "Limited",
    crew: "Available",
    passengerImpact: "Medium",
    maintenanceIssue: true,
  },
];
