import type { Contribution } from "../context";

export function buildOrchestrator(): Contribution {
  return {
    issues: [
      {
        id: "iss-a31-conflicts",
        severity: "high",
        priority: "P2",
        title: "Sources disagree about A31",
        detail: "Location, load, connections, wheelchairs, crew duty, aircraft type, fuel and priority differ between the keynote, schedule and workbook.",
        agentId: "orchestrator_agent",
        suggestion: "Verify with Dispatch before acting.",
        visibleTo: ["coo", "operations", "crew", "customer"],
        decisionId: null,
      },
    ],
    activity: [
      {
        id: "act-escalate",
        agentId: "orchestrator_agent",
        action: "escalate_blocked_decision_to_human",
        at: "12:24",
        description: "Sent the A31 decision to the COO.",
        reversible: false,
        visibleTo: ["coo", "operations"],
      },
    ],
  };
}
