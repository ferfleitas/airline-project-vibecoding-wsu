export type Authority =
  | "event_producer"
  | "hard_block"
  | "soft_recommend"
  | "coordinates"
  | "human_decides";

export type Evidence = {
  source: string;
  ref: string;
  statement: string;
};

export type AgentIdentity = {
  id: string;
  name: string;
  role: string;
};

export type AgentReport = {
  identity: AgentIdentity;
  inputs: string[];
  rules: string[];
  finding: string;
  evidence: Evidence[];
  recommendation: string;
  authority: Authority;
  humanCounterpart: string;
  unknowns: string[];
  mapLine: string;
};

export const AUTHORITY_LABEL: Record<Authority, string> = {
  event_producer: "Event producer",
  hard_block: "Hard block",
  soft_recommend: "Soft recommend",
  coordinates: "Coordinates, no veto",
  human_decides: "Human decides",
};
