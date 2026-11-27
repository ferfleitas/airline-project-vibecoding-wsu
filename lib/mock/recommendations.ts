import type { MockState, Priority, DecisionRecord, DecisionStatus, Scenario, FlightRef, MockAgent } from "@/lib/mock/types";

/**
 * MOCK RECOMMENDATION ENGINE.
 *
 * Deterministic rules over the mock scenario. No model is called. Each rule
 * states its trigger in code so a demo viewer can read why it fired.
 *
 * Configuration that really changes output: enabled status, maxPriority,
 * alertSensitivity, notifications, autoEscalateCritical. aggressiveness is
 * simulation-only and does not appear here.
 */

export const PRIORITY_RANK: Record<Priority, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };
const DEADLINE_MIN: Record<Priority, number> = { Critical: 30, High: 60, Medium: 120, Low: 240 };

export type Alternative = { title: string; note: string };

export type Recommendation = {
  id: string;
  ruleId: string;
  agentId: string;
  agentName: string;
  departmentId: string;
  flight: string;
  tail: string;
  route: string;
  title: string;
  situation: string;
  recommendation: string;
  reason: string;
  confidence: "High" | "Medium" | "Low";
  /** Priority after the agent's maxPriority cap. */
  priority: Priority;
  rawPriority: Priority;
  constraints: string[];
  alternatives: Alternative[];
  impact: string;
  requiredAction: string;
  alert: boolean;
  routedToAdmin: boolean;
  createdAt: string;
  deadline: string;
  status: DecisionStatus | "expired";
  decision: DecisionRecord | null;
};

type Draft = Omit<Recommendation, "id" | "ruleId" | "agentId" | "agentName" | "departmentId" | "flight" | "tail" | "route" | "priority" | "rawPriority" | "alert" | "routedToAdmin" | "createdAt" | "deadline" | "status" | "decision">;

type Rule = {
  id: string;
  agentId: string;
  when: (s: Scenario) => boolean;
  build: (s: Scenario, f: FlightRef) => Draft & { priority: Priority };
};

const RULES: Rule[] = [
  // Operations / Dispatch
  {
    id: "OPS-DIVERT",
    agentId: "dispatch",
    when: (s) => s.weather === "Severe" || s.severity === "Critical",
    build: (s, f) => ({
      title: `Diversion decision for ${f.id}`,
      priority: "Critical",
      situation: `${f.route} is under a ground stop or severe weather (${s.weather.toLowerCase()} weather, severity ${s.severity}). Reopening time is unknown.`,
      recommendation: "Do not continue toward the disrupted field. Prepare a divert to the nearest verified alternate and hold the final call for the pilot in command.",
      reason: "Continuing into a closed or severe-weather field leaves no margin if the stop lasts longer than the fuel plan allows.",
      confidence: s.weather === "Severe" ? "High" : "Medium",
      constraints: ["Reopening time unknown", "Alternate availability is not verified in mock data", "Fuel figures are not in the mock scenario"],
      alternatives: [
        { title: "Hold or continue", note: "Not recommended while the stop is unresolved." },
        { title: "Divert to verified alternate", note: "Requires a crew legality check first (see Crew)." },
        { title: "Return to origin", note: "Only if a human confirms it is legal." },
      ],
      impact: `Protects the fuel margin for ${f.passengers} passengers. Adds an estimated 60–90 minutes to the journey.`,
      requiredAction: "Pilot in command and dispatcher decide. Record the decision here.",
    }),
  },
  {
    id: "OPS-REPLACE-AIRCRAFT",
    agentId: "dispatch",
    when: (s) => s.aircraft !== "Available",
    build: (s, f) => ({
      title: `Aircraft replacement for ${f.id}`,
      priority: s.aircraft === "Unavailable" ? "Critical" : "High",
      situation: `Aircraft ${f.tail} is ${s.aircraft.toLowerCase()} for ${f.id} (${f.route}).`,
      recommendation: "Assign a reserve aircraft from the pool, or swap with a lower-priority rotation that has the same seat count.",
      reason: "The reserve aircraft meets the route range and seat requirement in the mock fleet table.",
      confidence: s.aircraft === "Unavailable" ? "Medium" : "High",
      constraints: ["Reserve aircraft must clear its maintenance check", "Seat count must cover the booked load"],
      alternatives: [
        { title: "Swap rotation", note: "Keeps the departure time, moves the delay to a lower-priority flight." },
        { title: "Cancel and rebook", note: "Removes the aircraft problem but moves the entire load to Passenger Experience." },
      ],
      impact: "Estimated 12 minutes of delay reduction versus waiting for the original aircraft.",
      requiredAction: "Operations manager approval.",
    }),
  },
  {
    id: "OPS-HOLD",
    agentId: "dispatch",
    when: (s) => s.weather === "Marginal",
    build: (_s, f) => ({
      title: `Hold departure check for ${f.id}`,
      priority: "Medium",
      situation: `Weather at ${f.route} is marginal.`,
      recommendation: "Hold the departure 20 minutes and re-check the weather before release.",
      reason: "Marginal conditions often clear within the hold window. No fuel shortfall is shown in the mock data.",
      confidence: "Medium",
      constraints: ["Hold time must fit the crew duty limit (see Crew)"],
      alternatives: [{ title: "Release now", note: "Only if the latest weather check is acceptable." }],
      impact: "Small delay, no diversion.",
      requiredAction: "Dispatcher acknowledgement.",
    }),
  },

  // Crew
  {
    id: "CREW-UNAVAILABLE",
    agentId: "crew",
    when: (s) => s.crew === "Unavailable",
    build: (_s, f) => ({
      title: `No crew available for ${f.id}`,
      priority: "Critical",
      situation: "The crew pool for this pairing has no available crew in the mock data.",
      recommendation: "Delay or cancel the departure until a reserve crew can be legally assigned.",
      reason: "Operating without a legal crew is not an option; no pairing in the mock pool meets the rest requirement.",
      confidence: "High",
      constraints: ["Reserve pool is empty", "Rest requirement must be met before duty"],
      alternatives: [{ title: "Reassign from another flight", note: "Requires a Crew Coordinator check of duty clocks." }],
      impact: "Full departure delay until a crew is found.",
      requiredAction: "Crew Coordinator decision.",
    }),
  },
  {
    id: "CREW-LIMITED",
    agentId: "crew",
    when: (s) => s.crew === "Limited",
    build: (_s, f) => ({
      title: `Limited crew reserve for ${f.id}`,
      priority: "High",
      situation: "Only one reserve crew is available in the mock pool.",
      recommendation: "Confirm the reserve crew and their duty clock before accepting any aircraft swap or divert.",
      reason: "A swap or divert adds duty time that the current reserve may not cover.",
      confidence: "Medium",
      constraints: ["Single reserve", "Duty clock not verified against the actual schedule"],
      alternatives: [{ title: "Wait for next reserve", note: "Adds delay but keeps the original crew plan." }],
      impact: "Protects crew legality for the next two legs.",
      requiredAction: "Crew Coordinator confirmation.",
    }),
  },
  {
    id: "CREW-DUTY-CHECK",
    agentId: "crew",
    when: (s) => s.weather === "Severe" && s.crew !== "Available",
    build: (_s, f) => ({
      title: `Duty clock check before any divert on ${f.id}`,
      priority: "Medium",
      situation: "Severe weather combined with a constrained crew pool.",
      recommendation: "Check the duty clock for the affected crew before the operations decision is taken.",
      reason: "A divert can push the crew past the duty limit even when the aircraft is available.",
      confidence: "Medium",
      constraints: ["Duty clock from mock data only"],
      alternatives: [],
      impact: "Input to the operations decision.",
      requiredAction: "Crew Coordinator note on the flight.",
    }),
  },

  // Passenger Experience
  {
    id: "PAX-REBOOK",
    agentId: "passenger",
    when: (s) => s.passengerImpact === "High",
    build: (_s, f) => ({
      title: `Rebook ${f.passengers} passengers on ${f.id}`,
      priority: "High",
      situation: `${f.passengers} booked passengers on ${f.id} (${f.route}). Passenger impact is high.`,
      recommendation: "Rebook by connection risk first, then by fare class. Hold seats on the next departures that have space.",
      reason: "Connection-risk ordering limits the number of missed connections.",
      confidence: "High",
      constraints: ["Seat availability changes every few minutes", "Booked count, not confirmed boarding"],
      alternatives: [{ title: "Rebook on partner carrier", note: "Not configured in the mock data." }],
      impact: `Reduces missed connections for an estimated ${Math.round(f.passengers * 0.12)} passengers.`,
      requiredAction: "Passenger Experience manager approval before bulk rebooking.",
    }),
  },
  {
    id: "PAX-CARE",
    agentId: "passenger",
    when: (s) => s.passengerImpact === "High" || (s.passengerImpact === "Medium" && s.weather === "Severe"),
    build: (_s, f) => ({
      title: `Care package for ${f.id} passengers`,
      priority: "Medium",
      situation: "A long delay is likely for this flight.",
      recommendation: "Offer meal vouchers and hotel rooms where the wait exceeds the care threshold. Flag wheelchair and unaccompanied minor passengers.",
      reason: "Care obligations start once the delay passes the policy threshold in the mock policy table.",
      confidence: "High",
      constraints: ["Hotel inventory not in mock data", "Assistance at the destination not verified"],
      alternatives: [{ title: "Voucher only", note: "Lower cost, lower satisfaction." }],
      impact: "Care cost estimate not configured in the mock data.",
      requiredAction: "Passenger Experience approval.",
    }),
  },
  {
    id: "PAX-NOTIFY",
    agentId: "passenger",
    when: (s) => s.severity === "High" || s.severity === "Critical",
    build: (_s, f) => ({
      title: `Status update for ${f.id} passengers`,
      priority: "Low",
      situation: "A disruption is in effect and passengers have not been updated.",
      recommendation: "Send one status update through an approved channel. Do not promise a departure time.",
      reason: "Unverified departure promises create rebooking waves.",
      confidence: "Medium",
      constraints: ["No message is sent by this console. Simulation only."],
      alternatives: [],
      impact: "Lower call volume.",
      requiredAction: "Approve message wording.",
    }),
  },

  // Maintenance
  {
    id: "MX-DEFERRED",
    agentId: "maintenance",
    when: (s) => s.maintenanceIssue,
    build: (s, f) => ({
      title: `Deferred item review on ${f.tail}`,
      priority: s.aircraft === "Unavailable" ? "Critical" : "High",
      situation: `Maintenance finding recorded against ${f.tail}, the aircraft on ${f.id}.`,
      recommendation: "Review the deferred item and its limit before the aircraft is assigned to any replacement.",
      reason: "The finding has a deferral limit that may expire during the disruption.",
      confidence: "High",
      constraints: ["Deferral limit date from mock data only"],
      alternatives: [{ title: "Rectify now", note: "Requires a maintenance slot and parts." }],
      impact: "Keeps the aircraft out of service until cleared.",
      requiredAction: "Maintenance controller decision.",
    }),
  },
];

function plus(base: Date, minutes: number): string {
  return new Date(base.getTime() + minutes * 60_000).toISOString();
}

function capPriority(raw: Priority, cap: MockAgent["config"]["maxPriority"]): Priority {
  return PRIORITY_RANK[raw] < PRIORITY_RANK[cap] ? cap : raw;
}

function alertFor(priority: Priority, agent: MockAgent): boolean {
  const sensitivity = agent.config.alertSensitivity;
  const threshold = sensitivity === "High" ? "Low" : sensitivity === "Medium" ? "Medium" : "High";
  const passes = PRIORITY_RANK[priority] <= PRIORITY_RANK[threshold];
  return passes && agent.config.notifications[priority];
}

/** Every recommendation the mock agents produce for the current scenario. */
export function buildRecommendations(state: MockState, now: Date): Recommendation[] {
  const scenario = state.scenario;
  const flight = state.flights.find((item) => item.id === scenario.flight) ?? state.flights[0];
  if (!flight) return [];
  const created = new Date(scenario.appliedAt);
  const out: Recommendation[] = [];

  for (const rule of RULES) {
    if (!rule.when(scenario)) continue;
    const agent = state.agents.find((item) => item.id === rule.agentId);
    if (!agent || agent.status !== "active") continue;

    const draft = rule.build(scenario, flight);
    const { priority: rawPriority, ...rest } = draft;
    const priority = capPriority(rawPriority, agent.config.maxPriority);
    const id = `${flight.id}:${rule.id}`;
    const routedToAdmin = agent.config.autoEscalateCritical && priority === "Critical";
    const deadline = plus(created, DEADLINE_MIN[priority]);
    const decision = state.decisions[id] ?? null;

    let status: Recommendation["status"];
    if (decision) status = decision.status;
    else if (routedToAdmin) status = "escalated";
    else if (now.toISOString() > deadline) status = "expired";
    else status = "pending";

    out.push({
      ...rest,
      id,
      ruleId: rule.id,
      agentId: agent.id,
      agentName: agent.name,
      departmentId: agent.departmentId,
      flight: flight.id,
      tail: flight.tail,
      route: flight.route,
      priority,
      rawPriority,
      alert: alertFor(priority, agent),
      routedToAdmin,
      createdAt: created.toISOString(),
      deadline,
      status,
      decision,
    });
  }

  return out.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.id.localeCompare(b.id));
}

export function scopeRecommendations(items: Recommendation[], departmentId: string | "all"): Recommendation[] {
  return departmentId === "all" ? items : items.filter((item) => item.departmentId === departmentId);
}

export function countByStatus(items: Recommendation[]): Record<Recommendation["status"], number> {
  const counts: Record<Recommendation["status"], number> = { pending: 0, approved: 0, rejected: 0, escalated: 0, delegated: 0, expired: 0 };
  for (const item of items) counts[item.status] += 1;
  return counts;
}
