import { buildRecommendations, scopeRecommendations, type Recommendation } from "@/lib/mock/recommendations";
import { readMockState, recordActivity, updateMockState } from "@/lib/mock/store";
import type { AgentConfig, AgentStatus, DecisionStatus, MockAgent } from "@/lib/mock/types";

/**
 * The seam between the UI and agent data. Pages depend on this interface only.
 * MockAgentProvider reads the editable mock state. A RealAgentProvider would
 * implement the same methods against the real runtime.
 */
export interface AgentProvider {
  listAgents(): Promise<MockAgent[]>;
  getAgent(id: string): Promise<MockAgent | null>;
  getRecommendations(agentId: string): Promise<Recommendation[]>;
  /** departmentId "all" returns every department. */
  getDecisions(departmentId: string | "all"): Promise<Recommendation[]>;
  updateConfiguration(agentId: string, config: Partial<AgentConfig>, actorId: string): Promise<MockAgent>;
  setAgentStatus(agentId: string, status: AgentStatus, actorId: string): Promise<MockAgent>;
  decide(input: {
    recommendationId: string;
    action: Exclude<DecisionStatus, "pending">;
    actorId: string;
    rationale: string;
    delegateTo?: string;
  }): Promise<Recommendation>;
}

export class MockAgentProvider implements AgentProvider {
  async listAgents(): Promise<MockAgent[]> {
    return readMockState().agents;
  }

  async getAgent(id: string): Promise<MockAgent | null> {
    return readMockState().agents.find((agent) => agent.id === id) ?? null;
  }

  async getRecommendations(agentId: string): Promise<Recommendation[]> {
    return buildRecommendations(readMockState(), new Date()).filter((item) => item.agentId === agentId);
  }

  async getDecisions(departmentId: string | "all"): Promise<Recommendation[]> {
    return scopeRecommendations(buildRecommendations(readMockState(), new Date()), departmentId);
  }

  async updateConfiguration(agentId: string, config: Partial<AgentConfig>, actorId: string): Promise<MockAgent> {
    let updated: MockAgent | undefined;
    updateMockState((state) => {
      const agent = state.agents.find((item) => item.id === agentId);
      if (!agent) throw new Error(`Unknown agent ${agentId}`);
      const { requireHumanApproval: _locked, ...editable } = config;
      agent.config = { ...agent.config, ...editable, requireHumanApproval: true };
      agent.version += 1;
      agent.updatedAt = new Date().toISOString();
      updated = agent;
      recordActivity(state, { actorId, departmentId: agent.departmentId, action: "Agent configuration changed", target: agent.name, detail: `Version ${agent.version}` });
    });
    if (!updated) throw new Error(`Unknown agent ${agentId}`);
    return updated;
  }

  async setAgentStatus(agentId: string, status: AgentStatus, actorId: string): Promise<MockAgent> {
    let updated: MockAgent | undefined;
    updateMockState((state) => {
      const agent = state.agents.find((item) => item.id === agentId);
      if (!agent) throw new Error(`Unknown agent ${agentId}`);
      agent.status = status;
      agent.version += 1;
      agent.updatedAt = new Date().toISOString();
      updated = agent;
      recordActivity(state, { actorId, departmentId: agent.departmentId, action: status === "active" ? "Agent enabled" : "Agent disabled", target: agent.name, detail: "Mock status change" });
    });
    if (!updated) throw new Error(`Unknown agent ${agentId}`);
    return updated;
  }

  async decide(input: Parameters<AgentProvider["decide"]>[0]): Promise<Recommendation> {
    const now = new Date();
    const current = buildRecommendations(readMockState(), now).find((item) => item.id === input.recommendationId);
    if (!current) throw new Error("That recommendation is not on the current scenario");
    if (current.status === "expired") throw new Error("The decision deadline has passed");
    if (current.decision && current.decision.status !== "escalated") throw new Error("This recommendation already has a recorded decision");

    updateMockState((state) => {
      state.decisions[input.recommendationId] = {
        status: input.action,
        actorId: input.actorId,
        at: now.toISOString(),
        rationale: input.rationale.trim().slice(0, 1000),
        ...(input.delegateTo ? { delegatedTo: input.delegateTo } : {}),
      };
      const verb = { approved: "Recommendation approved", rejected: "Recommendation rejected", escalated: "Recommendation escalated to admin", delegated: "Recommendation delegated" }[input.action];
      recordActivity(state, { actorId: input.actorId, departmentId: current.departmentId, action: verb, target: `${current.flight} · ${current.title}`, detail: input.rationale.trim().slice(0, 200) || "No rationale given" });
    });

    const after = buildRecommendations(readMockState(), now).find((item) => item.id === input.recommendationId);
    if (!after) throw new Error("Recommendation disappeared after decision");
    return after;
  }
}

export const agentProvider: AgentProvider = new MockAgentProvider();
