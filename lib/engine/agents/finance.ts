import { FACTS, check, count, money, option, type Context, type Contribution } from "../context";
import type { Check, DecisionDraft } from "../types";
import type { A31Choice } from "./operations";

export function financeA31(ctx: Context, choice: A31Choice): Check {
  if (choice.kind === "hold") return check("finance_agent", "unknown", "No holding cost in the sources.");
  if (choice.kind === "continue") return check("finance_agent", "ok", "No diversion cost.");
  const rooms = ctx.params.hotelHoldRooms;
  return check("finance_agent", "ok", `Estimated hotels: ${rooms} rooms = ${money(rooms * FACTS.rateMin)}–${money(rooms * FACTS.rateMax)}.`);
}

export function buildFinance(ctx: Context): Contribution {
  const low = FACTS.roomShortfall * FACTS.rateMin;
  const high = FACTS.roomShortfall * FACTS.rateMax;
  const range = `${money(low)}–${money(high)}`;
  const overThreshold = high > ctx.params.spendAlertThreshold;

  const decisions: DecisionDraft[] = [
    {
      id: "dec-hotels",
      title: "Network hotel room shortfall",
      subject: "MCI network · rooms needed against rooms available",
      agentId: "finance_agent",
      action: "attach_cost_estimate_to_each_option",
      minAutonomy: "human_decides",
      approver: "coo",
      summary: `${count(FACTS.roomsRequired)} rooms are needed and ${FACTS.roomsAvailable} are available. Buying a block affects spend, so a person decides.`,
      options: [
        option("buy_block", `Buy an extra block of ${count(FACTS.roomShortfall)} rooms`, `Covers ${count(FACTS.roomShortfall + FACTS.roomsAvailable)} rooms needed.`, `${range} (workbook rates).`, [
          check("finance_agent", overThreshold ? "risk" : "ok", `Cost ${range}. Alert threshold ${money(ctx.params.spendAlertThreshold)}.`),
          check("customer_service_agent", "ok", "Covers the estimated room need."),
          check("safety_agent", "ok", "No passengers stay in the terminal."),
        ]),
        option("hotel_priority", "Hotels for vulnerable and connecting passengers only", "Wheelchairs, minors and connections first; others on later or next-day flights.", "Partial. Depends on the final passenger list.", [
          check("customer_service_agent", "ok", "Follows the passenger priority order."),
          check("finance_agent", "unknown", "Cost depends on the final list."),
          check("safety_agent", "ok", "No operating risk."),
        ]),
        option("no_hotel", "No hotels; passengers wait in the terminal", "No hotel cost, more crowding.", "No hotel cost.", [
          check("safety_agent", "risk", "Terminal crowding risk."),
          check("customer_service_agent", "risk", `${count(FACTS.networkNotCovered)} passengers without later capacity and without a hotel.`),
          check("finance_agent", "ok", "No cost."),
        ]),
      ],
      assumptions: ["MCI hotel rate range from the workbook. No delegated spend limit is in the sources."],
      visibleTo: ["coo", "finance", "customer", "logistics"],
    },
  ];

  if (overThreshold) {
    decisions.push({
      id: "dec-finance-threshold",
      title: "Hotel exposure is above the spend alert threshold",
      subject: `Up to ${money(high)} against ${money(ctx.params.spendAlertThreshold)}`,
      agentId: "finance_agent",
      action: "alert_on_budget_threshold",
      approver: "finance",
      summary: "Finance informs the decision; it does not veto operations.",
      options: [
        option("notify_coo", "Send the cost range to the COO before the hotel decision", "The COO decides with the exposure in view.", range, [
          check("finance_agent", "ok", "Puts the cost in front of the decision maker."),
        ]),
        option("track_only", "Track spend without a separate notice", "The range stays on the hotel suggestion.", range, [
          check("finance_agent", "risk", "The threshold breach may be missed."),
        ]),
      ],
      assumptions: ["Exposure uses the highest workbook hotel rate."],
      visibleTo: ["coo", "finance"],
    });
  }

  return {
    decisions,
    issues: [
      {
        id: "iss-hotels",
        severity: "critical",
        priority: "P2",
        title: "Network hotel room shortfall",
        detail: `${count(FACTS.roomsRequired)} rooms needed, ${FACTS.roomsAvailable} available: ${count(FACTS.roomShortfall)} short.`,
        agentId: "finance_agent",
        suggestion: "The COO chooses between a room block, priority hotels or none.",
        visibleTo: ["coo", "finance", "customer", "logistics"],
        decisionId: "dec-hotels",
      },
    ],
    activity: [
      {
        id: "act-cost",
        agentId: "finance_agent",
        action: "attach_cost_estimate_to_each_option",
        at: "12:22",
        description: "Attached cost estimates to hotel and diversion options.",
        reversible: true,
        visibleTo: ["coo", "finance"],
      },
    ],
  };
}
