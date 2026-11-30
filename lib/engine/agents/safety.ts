import { FACTS, check, count, option, type Context, type Contribution } from "../context";
import type { Check } from "../types";
import { fuelMargin, fuelVerdict, type A31Choice } from "./operations";

export function safetyA31(ctx: Context, choice: A31Choice): Check {
  if (choice.kind === "continue") return check("safety_agent", "unknown", "Cannot be verified without landing clearance.");
  const margin = fuelMargin(ctx, choice);
  const verdict = fuelVerdict(ctx, margin);
  if (choice.kind === "hold") {
    return check("safety_agent", verdict === "not_viable" ? "not_viable" : "risk", `Only alternates within ${Math.max(margin, 0)} min stay reachable after the hold.`);
  }
  const note = verdict === "not_viable" ? "Blocked: not enough fuel." : verdict === "risk" ? "Minimal fuel margin." : "Fuel margin is sufficient.";
  return check("safety_agent", verdict, note);
}

export function buildSafety(): Contribution {
  return {
    decisions: [
      {
        id: "dec-safety-crowding",
        title: "Terminal crowding risk at MCI",
        subject: `${count(FACTS.networkNotCovered)} passengers without later capacity`,
        agentId: "safety_agent",
        action: "alert_human_safety_officer",
        approver: "safety",
        summary: "Stranded passengers may crowd the terminal. Choose the safety response.",
        options: [
          option("open_watch", "Open a terminal safety watch", "Duty officer monitors crowding with the station.", "Staff time not estimated.", [
            check("safety_agent", "ok", "Gives a named person ownership of the risk."),
            check("airport_logistics_agent", "unknown", "Station staffing is not in the sources."),
          ]),
          option("monitor_only", "Monitor from the dashboard only", "No extra staff assigned.", "No cost.", [
            check("safety_agent", "risk", "Crowding may be noticed late."),
          ]),
        ],
        assumptions: ["Terminal capacity is not in the sources."],
        visibleTo: ["coo", "safety", "customer", "logistics"],
      },
    ],
  };
}
