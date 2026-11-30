import workbook from "../../../data/seed/workbook.json";
import { check, option, type Context, type Contribution } from "../context";
import type { Check } from "../types";
import type { A31Choice } from "./operations";

export function logisticsA31(choice: A31Choice): Check {
  if (choice.kind === "hold") return check("airport_logistics_agent", "ok", "No station support needed while holding.");
  if (choice.kind === "continue") return check("airport_logistics_agent", "unknown", "MCI gate availability after reopening is not in the sources.");
  return check("airport_logistics_agent", "unknown", `No gate, fuel or staff data for ${choice.field.code}.`);
}

export function buildLogistics(ctx: Context): Contribution {
  const near = workbook.hotels.filter((h) => Number(h["Miles from MCI"]) <= ctx.params.maxHotelMiles);
  const shuttle = near.filter((h) => h["Shuttle"] === "Yes");
  const rooms = near.reduce((sum, h) => sum + Number(h["Rooms Available"]), 0);
  const seats = shuttle.reduce((sum, h) => sum + Number(h["Bus Capacity per Trip"]), 0);

  return {
    decisions: [
      {
        id: "dec-logistics-shuttles",
        title: "Request hotel shuttle support at MCI",
        subject: `${near.length} hotels within ${ctx.params.maxHotelMiles} miles · ${rooms} rooms`,
        agentId: "airport_logistics_agent",
        action: "request_vendor_support (shuttles, fuel, catering)",
        approver: "logistics",
        summary: "Vendors are contacted only after a person approves.",
        options: [
          option("request_shuttles", `Request shuttles from ${shuttle.length} nearby hotels`, `${seats} seats per round of trips.`, "Vendor cost not estimated.", [
            check("airport_logistics_agent", shuttle.length ? "ok" : "not_viable", shuttle.length ? `Hotels: ${shuttle.map((h) => h["Hotel"]).join(", ")}.` : "No hotel with a shuttle inside the distance limit."),
            check("finance_agent", "unknown", "Vendor cost not estimated."),
          ]),
          option("wait", "Wait for the hotel decision", "Avoids committing vendors early.", "No cost.", [
            check("airport_logistics_agent", "risk", "Late requests may find no vehicles."),
          ]),
        ],
        assumptions: ["Shuttle capacity from the hotel inventory sheet."],
        visibleTo: ["coo", "logistics", "customer"],
      },
    ],
  };
}
