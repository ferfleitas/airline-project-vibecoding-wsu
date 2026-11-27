import mockFile from "@/data/mockups/mci-ground-stop.json";

/**
 * Illustrative scenario records. Everything from this module is SIMULATED:
 * no recorded runtime produced it. Pages must label it as such.
 */
export type MockStep = { at: string; label: string; actor: string; state: string };

export type MockExecution = {
  id: string;
  scenario: string;
  status: string;
  trigger: string;
  startedAt: string;
  environment: string;
  outcome: string;
  steps: MockStep[];
};

export type MockAuditEvent = {
  id: string;
  at: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
  source: string;
};

export type MockScenario = {
  id: string;
  title: string;
  window: string;
  severity: string;
  status: string;
  hub: string;
  affectedAreas: string[];
  focusTail: string;
  summary: string;
};

export type MockData = {
  notice: string;
  scenario: MockScenario;
  executions: MockExecution[];
  auditEvents: MockAuditEvent[];
  configuration: {
    profileFields: string[];
    runtimeNotConfigured: string[];
    scenarioFields: string[];
  };
};

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function check(condition: boolean, message: string): void {
  if (!condition) throw new Error(`Mock data is malformed: ${message}`);
}

function validate(raw: unknown): MockData {
  check(typeof raw === "object" && raw !== null, "root must be an object");
  const data = raw as MockData;
  check(typeof data.notice === "string", "notice");
  check(typeof data.scenario?.id === "string", "scenario.id");
  check(isStringArray(data.scenario.affectedAreas), "scenario.affectedAreas");
  check(Array.isArray(data.executions), "executions");
  for (const run of data.executions) {
    check(typeof run.id === "string", "execution.id");
    check(Array.isArray(run.steps), "execution.steps");
  }
  check(Array.isArray(data.auditEvents), "auditEvents");
  check(isStringArray(data.configuration.runtimeNotConfigured), "configuration.runtimeNotConfigured");
  return data;
}

const MOCK: MockData = validate(mockFile);

export function mockNotice(): string {
  return MOCK.notice;
}

export function mockScenario(): MockScenario {
  return MOCK.scenario;
}

export function mockExecutions(): MockExecution[] {
  return MOCK.executions;
}

export function mockExecution(id: string): MockExecution | null {
  return MOCK.executions.find((run) => run.id === id) ?? null;
}

export function mockAuditEvents(): MockAuditEvent[] {
  return MOCK.auditEvents;
}

export function mockConfiguration(): MockData["configuration"] {
  return MOCK.configuration;
}
