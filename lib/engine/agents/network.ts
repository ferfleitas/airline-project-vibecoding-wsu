import schedule from "../../../data/seed/schedule.json";
import tiers from "../../../data/seed/tiers.json";
import { check, option, type Context, type Contribution } from "../context";
import { pendingDepartures } from "../flights";

export function buildNetwork(ctx: Context): Contribution {
  const includeP3 = ctx.params.consolidateP3 === 1;
  const pending = pendingDepartures();
  const p4 = pending.filter((f) => f.priority === "P4").length;
  const p3 = pending.filter((f) => f.priority === "P3").length;
  const flights = (n: number) => (n === 1 ? "flight" : "flights");
  const label = includeP3 ? `${p4} low-priority and ${p3} normal-priority ${flights(p3)}` : `${p4} low-priority ${flights(p4)}`;
  const tier1 = tiers.tier1.map((t) => t.station);
  const tier1Flights = schedule.flights.filter((f) => tier1.includes(f.destinationCode)).length;

  return {
    decisions: [
      {
        id: "dec-consolidation",
        title: `Consolidate ${label}`,
        subject: "Network · consolidation candidates",
        agentId: "network_planning_agent",
        action: "recommend_flight_consolidation_or_cancellation_set",
        approver: "coo",
        noRecommendation: true,
        summary: "Cancelling or consolidating flights is a human decision. The agent lists options and effects.",
        options: [
          option("consolidate", `Consolidate the ${label}`, "Cancel or combine lower-priority flights.", "Crew and aircraft savings not estimated.", [
            check("customer_service_agent", "risk", "Passengers on those flights must be rebooked."),
            check("finance_agent", "unknown", "Savings not estimated."),
            check("legal_agent", "unknown", "Passenger obligations to be confirmed."),
            check("safety_agent", "ok", "No operating risk."),
          ]),
          option("keep", "Keep them and move aircraft from top and high-priority flights", "No cancellations; needs extra crews.", "Extra crew cost not estimated.", [
            check("crew_scheduling_agent", "risk", "Needs extra crews and reserves."),
            check("maintenance_agent", "unknown", "Deadlines of moved aircraft not verified."),
          ]),
          option("wait_2h", "Wait 2 h and review again", "Re-evaluate with new reopening information.", "No direct cost.", [
            check("weather_atc_feed", "risk", "Reopening is unknown and weather may worsen."),
          ]),
        ],
        assumptions: ["Priority comes from the daily operating schedule. Only flights that have not left by 12:20 are candidates."],
        visibleTo: ["coo", "network", "operations", "customer"],
      },
      {
        id: "dec-network-recovery",
        title: "Protect tomorrow's Tier 1 network",
        subject: `${tier1Flights} flights to Tier 1 stations (${tier1.join(", ")})`,
        agentId: "network_planning_agent",
        action: "recommend_ferry_flights",
        approver: "network",
        summary: "Choose how to position aircraft for the next operating day.",
        options: [
          option("prepare_ferry", "Prepare ferry plans to Tier 1 stations", "Plans stay drafts until reopening is known.", "Ferry cost not estimated.", [
            check("network_planning_agent", "ok", "Protects the highest-frequency routes."),
            check("maintenance_agent", "unknown", "Aircraft eligibility must be checked against blocks."),
            check("crew_scheduling_agent", "unknown", "Ferry crews not identified."),
          ]),
          option("recover_in_place", "Recover from current positions", "No ferry flights.", "No ferry cost.", [
            check("network_planning_agent", "risk", "Morning departures may start out of position."),
          ]),
        ],
        assumptions: ["Tier 1 list from the tiers sheet."],
        visibleTo: ["coo", "network", "operations", "maintenance"],
      },
    ],
  };
}
