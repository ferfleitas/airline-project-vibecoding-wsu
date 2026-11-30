import { FACTS, check, count, option, type Context, type Contribution } from "../context";
import type { Check } from "../types";
import { dutyLeft } from "./crew";
import type { A31Choice } from "./operations";

export function legalA31(ctx: Context, choice: A31Choice): Check {
  if (dutyLeft(ctx, choice) < 0) {
    return check("legal_agent", "not_viable", "Projected duty would be exceeded (rule R01).");
  }
  return check("legal_agent", "unknown", "Regulatory tables are not loaded into the engine; compliance is not confirmed (rule G12).");
}

export function buildLegal(): Contribution {
  return {
    decisions: [
      {
        id: "dec-legal-rights",
        title: "Passenger rights obligations for delayed and cancelled flights",
        subject: `${count(FACTS.networkNotCovered)} passengers without later capacity`,
        agentId: "legal_agent",
        action: "flag_passenger_rights_obligations",
        approver: "legal",
        summary: "Confirm how refund and care obligations are applied before messages and rebooking go out.",
        options: [
          option("issue_checklist", "Issue the obligations checklist to Customer Service", "Customer Service works from one approved checklist.", "No direct cost.", [
            check("legal_agent", "unknown", "Checklist text must be confirmed against the primary source (rules file spot checks)."),
            check("customer_service_agent", "ok", "Gives agents consistent guidance."),
          ]),
          option("case_review", "Review cases one by one", "Legal reviews each exception request.", "Staff time not estimated.", [
            check("legal_agent", "ok", "No interpretation without review."),
            check("customer_service_agent", "risk", "Slows reaccommodation."),
          ]),
        ],
        assumptions: ["Rules R10–R14 are listed in regulatory_rules_v1.json and not yet evaluated by the engine."],
        visibleTo: ["coo", "legal", "customer", "comms"],
      },
    ],
    issues: [
      {
        id: "iss-legal-rules",
        severity: "high",
        priority: "P2",
        title: "Regulatory checks report Unknown",
        detail: "The engine does not evaluate the regulatory rules file yet, so compliance cannot be confirmed.",
        agentId: "legal_agent",
        suggestion: "A compliance officer verifies duty, fuel and passenger obligations by hand.",
        visibleTo: ["coo", "legal"],
        decisionId: null,
      },
    ],
  };
}
