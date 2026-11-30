import { check, option, type Context, type Contribution } from "../context";

export function buildComms(ctx: Context): Contribution {
  const minutes = ctx.params.messageUpdateMinutes;
  const draft = `"Departures to Kansas City (MCI) are on hold. We do not yet know when they will resume. Next update in ${minutes} minutes."`;
  return {
    decisions: [
      {
        id: "dec-comms-message",
        title: "Customer message about the MCI ground stop",
        subject: "Draft for approval",
        agentId: "communications_agent",
        action: "publish_new_or_sensitive_message",
        approver: "comms",
        noRecommendation: true,
        summary: "Nothing is published without human approval. No sending happens from this prototype.",
        options: [
          option("approve_draft", "Approve the draft", draft, "No direct cost.", [
            check("communications_agent", "ok", "States only confirmed facts."),
            check("legal_agent", "unknown", "Wording not reviewed by Legal."),
          ]),
          option("hold_message", "Hold until reopening information is confirmed", "No message yet.", "No cost.", [
            check("communications_agent", "risk", "Rumors may spread without an official statement."),
          ]),
        ],
        assumptions: ["No arrival or reopening time is promised."],
        visibleTo: ["coo", "comms", "customer", "legal"],
      },
    ],
  };
}
