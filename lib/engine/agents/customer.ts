import { FACTS, check, count, money, option, type Context, type Contribution } from "../context";
import type { Check } from "../types";
import type { A31Choice } from "./operations";

export function customerA31(choice: A31Choice): Check {
  if (choice.kind === "hold") {
    return check("customer_service_agent", "risk", `Delays reaccommodation of ${FACTS.passengers} passengers (${FACTS.connections} connections, ${FACTS.wheelchairs} wheelchairs).`);
  }
  if (choice.kind === "continue") {
    return check("customer_service_agent", "risk", `Passengers return to MCI during the ground stop. ${FACTS.roomsAvailable} hotel rooms in the city.`);
  }
  return check("customer_service_agent", "unknown", `No hotel or later-flight inventory for ${choice.field.code}.`);
}

export function buildCustomer(ctx: Context): Contribution {
  const rooms = ctx.params.hotelHoldRooms;
  return {
    decisions: [
      {
        id: "dec-pax-reaccommodation",
        title: `Reaccommodate ${FACTS.passengers} passengers from A31`,
        subject: `A31 passengers · ${FACTS.connections} connections · ${FACTS.wheelchairs} wheelchairs`,
        agentId: "customer_service_agent",
        action: "propose_mass_reaccommodation",
        approver: "customer",
        summary: "The agent proposes the reaccommodation plan.",
        options: [
          option("later_mci_den", `Later MCI–DEN flights (${FACTS.laterSeats} seats)`, `Rebooks up to ${FACTS.laterSeats} A31 passengers on later flights.`, "Ticket cost not estimated.", [
            check("customer_service_agent", "risk", `${FACTS.notCovered} of ${FACTS.passengers} passengers stay uncovered.`),
            check("finance_agent", "unknown", "Ticket cost not estimated."),
            check("safety_agent", "ok", "No operating risk."),
          ]),
          option("via_dal", "Rebook through a DAL connection", "The DEN sheet rates the DAL connection recovery as Good.", "Ticket cost not estimated.", [
            check("customer_service_agent", "ok", "Alternative connection rated Good in the workbook."),
            check("finance_agent", "unknown", "Ticket cost not estimated."),
            check("safety_agent", "ok", "No operating risk."),
          ]),
          option("next_day_hotel", "Rebook next day with hotel", `Needs ${FACTS.hotelRooms} rooms for A31 and more for the network.`, `${money(FACTS.hotelRooms * FACTS.rateMin)}–${money(FACTS.hotelRooms * FACTS.rateMax)} for A31 only.`, [
            check("customer_service_agent", "risk", `${FACTS.roomsAvailable} MCI rooms for the whole network.`),
            check("finance_agent", "risk", "Higher hotel exposure."),
            check("safety_agent", "ok", "No operating risk."),
          ]),
        ],
        assumptions: [`Later seats: ${FACTS.laterSeats} on the A31 row and ${FACTS.openSeatsDen} on the DEN sheet. The sources conflict.`],
        visibleTo: ["coo", "customer", "operations"],
      },
      {
        id: "dec-hotel-hold",
        title: `Hold ${rooms} hotel rooms for A31`,
        subject: "Preventive, reversible hold",
        agentId: "customer_service_agent",
        action: "hold_hotel_rooms_preventively",
        approver: "customer",
        summary: "A person approves before any room is held.",
        options: [
          option("hold_rooms", `Hold ${rooms} rooms`, "Release them if the passengers continue the same day.", `Up to ${money(rooms * FACTS.rateMax)}.`, [
            check("customer_service_agent", rooms > FACTS.roomsAvailable ? "not_viable" : "ok", `${FACTS.roomsAvailable} rooms available in the workbook.`),
            check("finance_agent", "ok", `Maximum ${money(rooms * FACTS.rateMax)}.`),
          ]),
          option("no_hold", "Do not hold rooms yet", "Wait for the A31 decision.", "No cost.", [
            check("customer_service_agent", "risk", "Rooms may sell out."),
          ]),
        ],
        assumptions: ["Room estimate from the passenger recovery sheet."],
        visibleTo: ["coo", "customer", "logistics", "finance"],
      },
    ],
    issues: [
      {
        id: "iss-pax-a31",
        severity: "high",
        priority: "P2",
        title: `${FACTS.passengers} A31 passengers without a reaccommodation plan`,
        detail: `${FACTS.connections} connections, ${FACTS.wheelchairs} wheelchairs. ${FACTS.laterSeats} later seats; ${FACTS.notCovered} stay uncovered.`,
        agentId: "customer_service_agent",
        suggestion: "Wheelchairs first, then connections, then everyone else.",
        visibleTo: ["coo", "customer"],
        decisionId: "dec-pax-reaccommodation",
      },
      {
        id: "iss-uncovered",
        severity: "critical",
        priority: "P2",
        title: "Passengers without later capacity",
        detail: `${count(FACTS.networkNotCovered)} passengers have no seat on a later flight.`,
        agentId: "customer_service_agent",
        suggestion: "See the hotel and consolidation suggestions.",
        visibleTo: ["coo", "customer", "network"],
        decisionId: null,
      },
    ],
    activity: [
      {
        id: "act-rank",
        agentId: "customer_service_agent",
        action: "rank_passengers_by_priority_order",
        at: "12:23",
        description: "Ranked the passenger list: minors, wheelchairs, connections, then local passengers.",
        reversible: true,
        visibleTo: ["coo", "customer"],
      },
    ],
  };
}
