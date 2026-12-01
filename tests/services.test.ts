import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, db } from "../lib/server/db";
import { loadModel, notificationsFor } from "../lib/server/model";
import { defaultMatrix, suggestionActions } from "../lib/server/permissions";
import * as repo from "../lib/server/repo";
import { buildReport } from "../lib/server/report";
import { restoreAgent, saveAgent, saveApp, saveParams, savePermissions } from "../lib/server/services/settings";
import { acknowledge, clearAircraft, decide, releaseBlock, resetScenario } from "../lib/server/services/suggestions";
import { createUser, login, resetPassword, updateUser, userForToken } from "../lib/server/services/users";

const user = (name: string) => repo.findCredentials(name)!.user;
const view = (id: string) => loadModel().decisions.find((d) => d.id === id)!;

function act(who: string, id: string, mode: string, optionId?: string) {
  const d = view(id);
  return decide(user(who), { decisionId: id, mode, optionId: optionId ?? d.recommendedOptionId ?? d.options[0].id, comment: "", fingerprint: d.fingerprint });
}

beforeEach(() => closeDb()); // a fresh in-memory database for every test

describe("what the pages tell people", () => {
  it("names only the actions an account has", () => {
    const matrix = defaultMatrix();
    expect(suggestionActions(user("viewer"), matrix)).toBeNull();
    expect(suggestionActions(user("crew"), matrix)).toBe("accept, reject or escalate");
    expect(suggestionActions(user("crew"), { ...matrix, manager: ["suggestions.escalate"] })).toBe("escalate");
    expect(suggestionActions(user("admin"), matrix)).toBe("accept or reject");
  });

  it("says when the A31 decision time has passed, without asking for a re-review", () => {
    const start = Date.now();
    repo.setSetting("scenario.startedAt", new Date(start).toISOString(), "test");
    const a31 = (minutes: number) => loadModel(start + minutes * 60_000).decisions.find((d) => d.id === "dec-a31-airborne")!;
    expect(a31(22).deadlinePassed).toBe(false);
    expect(a31(22).deadline).toMatch(/^Decide before about 12:43/);
    expect(a31(23).deadlinePassed).toBe(true);
    expect(a31(23).deadline).toMatch(/12:43 decision time has passed/);
    expect(a31(23).fingerprint).toBe(a31(0).fingerprint);
  });
});

describe("suggestions", () => {
  it("lets only the deciding department accept", () => {
    expect(act("finance", "dec-crew-reserve", "accept").ok).toBe(false);
    expect(act("viewer", "dec-ops-delays", "accept").ok).toBe(false);
    expect(act("crew", "dec-crew-reserve", "accept").ok).toBe(true);
    expect(view("dec-crew-reserve").status).toBe("accepted");
    expect(act("crew", "dec-crew-reserve", "reject").ok).toBe(false);
  });

  it("locks an escalated suggestion to the administrator", () => {
    expect(act("crew", "dec-crew-reserve", "escalate").ok).toBe(true);
    expect(act("crew", "dec-crew-reserve", "accept").ok).toBe(false);
    expect(act("crew", "dec-crew-reserve", "reject").ok).toBe(false);
    expect(act("admin", "dec-crew-reserve", "accept").ok).toBe(true);
  });

  it("asks for re-review when inputs change after approval", () => {
    act("admin", "dec-a31-airborne", "accept");
    expect(view("dec-a31-airborne").status).toBe("accepted");
    saveParams(user("admin"), "sw_operations_agent", { fuelFlexMinutes: 45 }, "New reading");
    expect(view("dec-a31-airborne").status).toBe("needs_review");
    expect(view("dec-a31-airborne").pending).toBe(true);
  });

  it("refuses a decision made on an outdated version", () => {
    const old = view("dec-a31-airborne");
    saveParams(user("admin"), "sw_operations_agent", { holdWaitMinutes: 30 }, "");
    const result = decide(user("admin"), { decisionId: old.id, mode: "accept", optionId: old.recommendedOptionId!, comment: "", fingerprint: old.fingerprint });
    expect(result.ok).toBe(false);
  });

  it("releases blocks by administrator only, and drops a release when the block changes", () => {
    const id = "dec-a31-airborne";
    expect(act("admin", id, "accept", "divert_DEN").ok).toBe(false);
    expect(releaseBlock(user("operations"), id, "divert_DEN", "checked").ok).toBe(false);
    expect(releaseBlock(user("admin"), id, "divert_DEN", "").ok).toBe(false);
    expect(releaseBlock(user("admin"), id, "divert_DEN", "Fuel confirmed").ok).toBe(true);
    expect(view(id).options.find((o) => o.id === "divert_DEN")!.effectiveBlocked).toBe(false);
    saveParams(user("admin"), "sw_operations_agent", { alt_DEN: 120 }, "");
    expect(view(id).options.find((o) => o.id === "divert_DEN")!.effectiveBlocked).toBe(true);
  });

  it("lets Maintenance or the administrator clear aircraft", () => {
    expect(clearAircraft(user("crew"), "A02", "done").ok).toBe(false);
    expect(clearAircraft(user("maintenance"), "A02", "Inspected").ok).toBe(true);
    expect(loadModel().aircraft.find((a) => a.aircraftId === "A02")!.blocked).toBe(false);
  });

  it("restarts the scenario without losing users or the audit log", () => {
    act("crew", "dec-crew-reserve", "accept");
    const before = repo.auditEntries().length;
    expect(resetScenario(user("crew")).ok).toBe(false);
    expect(resetScenario(user("admin")).ok).toBe(true);
    expect(view("dec-crew-reserve").status).toBe("pending");
    expect(repo.auditEntries().length).toBe(before + 1);
  });
});

describe("alerts and visibility", () => {
  it("shows departments only their own alerts", () => {
    const model = loadModel();
    const crew = notificationsFor(model, user("crew"));
    expect(crew.some((n) => n.id.startsWith("aircraft:"))).toBe(false);
    expect(notificationsFor(model, user("maintenance")).some((n) => n.id.startsWith("aircraft:"))).toBe(true);
  });

  it("marks alerts overdue until someone responsible acknowledges them", () => {
    const later = Date.now() + 3_600_000;
    const find = () => notificationsFor(loadModel(), user("crew"), later).find((n) => n.id.startsWith("decision:dec-crew-reserve"))!;
    expect(find().overdue).toBe(true);
    expect(acknowledge(user("crew"), find().id).ok).toBe(true);
    expect(find().overdue).toBe(false);
  });

  it("limits the report to the department", () => {
    act("crew", "dec-crew-reserve", "accept");
    const finance = buildReport(loadModel(), user("finance"));
    expect(finance.agents).toHaveLength(1);
    expect(finance.audit.every((a) => a.departmentId === "finance")).toBe(true);
    expect(finance.decisions.some((d) => d.title.startsWith("Order of work"))).toBe(false);
    expect(buildReport(loadModel(), user("admin")).agents).toHaveLength(12);
  });
});

describe("settings", () => {
  it("is limited to administrators until the permission is granted, and only for the own agent", () => {
    const values = { crewRiskMarginMinutes: 90 };
    expect(saveParams(user("crew"), "crew_scheduling_agent", values, "").ok).toBe(false);
    const matrix = defaultMatrix();
    matrix.manager.push("agents.configure");
    expect(savePermissions(user("crew"), matrix).ok).toBe(false);
    expect(savePermissions(user("admin"), matrix).ok).toBe(true);
    expect(saveParams(user("crew"), "crew_scheduling_agent", values, "").ok).toBe(true);
    expect(saveParams(user("crew"), "safety_agent", { fuelRiskMarginMinutes: 20 }, "").ok).toBe(false);
    expect(saveAgent(user("crew"), "crew_scheduling_agent", { enabled: false }).ok).toBe(false);
    expect(saveApp(user("crew"), "crew_scheduling_agent.simulated_crew_roster_db", { failed: true }).ok).toBe(false);
  });

  it("keeps simulation controls with the administrator", () => {
    const app = "crew_scheduling_agent.simulated_crew_roster_db";
    const matrix = defaultMatrix();
    matrix.manager.push("agents.configure");
    savePermissions(user("admin"), matrix);
    expect(saveApp(user("crew"), app, { maxAgeMin: 20 }).ok).toBe(true);
    expect(saveApp(user("crew"), app, { dataAgeMin: 99 }).ok).toBe(false);
    saveApp(user("admin"), app, { failed: true });
    expect(restoreAgent(user("crew"), "crew_scheduling_agent").ok).toBe(false);
    expect(restoreAgent(user("admin"), "crew_scheduling_agent").ok).toBe(true);
  });

  it("saves nothing when one value is invalid", () => {
    const result = saveParams(user("admin"), "sw_operations_agent", { holdWaitMinutes: 25, groundMinutesAfterDiversion: 9999 }, "");
    expect(result.ok).toBe(false);
    expect(loadModel().settings.params.holdWaitMinutes).toBe(20);
  });

  it("cannot give viewers decision rights", () => {
    const matrix = defaultMatrix();
    matrix.viewer.push("suggestions.decide");
    expect(savePermissions(user("admin"), matrix).ok).toBe(false);
  });
});

describe("users and sessions", () => {
  const input = { username: "newcrew", name: "New Person", title: "", departmentId: "crew", level: "manager" };

  it("creates a user who can sign in, then removes access when disabled", () => {
    expect(createUser(user("crew"), input, "long-password").ok).toBe(false);
    expect(createUser(user("admin"), input, "short").ok).toBe(false);
    expect(createUser(user("admin"), input, "long-password").ok).toBe(true);
    const { token } = login("newcrew", "long-password");
    expect(userForToken(token!)?.username).toBe("newcrew");
    updateUser(user("admin"), user("newcrew").id, { ...input, active: false });
    expect(userForToken(token!)).toBeNull();
    expect(login("newcrew", "long-password").ok).toBe(false);
  });

  it("locks sign-in after repeated failures; a password reset unlocks it", () => {
    for (let i = 0; i < 5; i++) login("crew", "wrong");
    expect(login("crew", "1234").ok).toBe(false);
    resetPassword(user("admin"), user("crew").id, "another-password");
    expect(login("crew", "another-password").ok).toBe(true);
  });

  it("expires sessions", () => {
    const { token } = login("crew", "1234");
    expect(userForToken(token!, Date.now() + 9 * 3_600_000)).toBeNull();
  });

  it("does not recognize a stored session on another database", () => {
    const { token } = login("crew", "1234");
    closeDb();
    expect(userForToken(token!)).toBeNull();
  });

  it("keeps at least one administrator", () => {
    const admin = user("admin");
    const profile = { name: admin.name, title: admin.title, departmentId: "coo", level: "viewer", active: true };
    expect(updateUser(admin, admin.id, profile).ok).toBe(false);
  });
});

describe("signed sessions (serverless hosting)", () => {
  const secret = "test-secret-that-is-at-least-32-characters";
  beforeEach(() => vi.stubEnv("SESSION_SECRET", secret));
  afterEach(() => vi.unstubAllEnvs());

  it("recognizes the user on another instance with its own database", () => {
    const { token } = login("crew", "1234");
    closeDb();
    expect(userForToken(token!)?.username).toBe("crew");
  });

  it("rejects a changed token or a different secret", () => {
    const { token } = login("crew", "1234");
    const [, signature] = token!.split(".");
    const forged = Buffer.from(JSON.stringify({ userId: "u-admin", createdAt: Date.now() })).toString("base64url");
    expect(userForToken(`${forged}.${signature}`)).toBeNull();
    expect(userForToken(`${token}x`)).toBeNull();
    expect(userForToken("not-a-token")).toBeNull();
    vi.stubEnv("SESSION_SECRET", `${secret}-changed`);
    expect(userForToken(token!)).toBeNull();
  });

  it("expires sessions and refuses disabled users", () => {
    const { token } = login("crew", "1234");
    expect(userForToken(token!, Date.now() + 9 * 3_600_000)).toBeNull();
    const crew = user("crew");
    updateUser(user("admin"), crew.id, { name: crew.name, title: crew.title, departmentId: "crew", level: "manager", active: false });
    expect(userForToken(token!)).toBeNull();
  });

  it("refuses a short secret", () => {
    vi.stubEnv("SESSION_SECRET", "short");
    expect(() => login("crew", "1234")).toThrow(/at least 32/);
  });
});

describe("audit log", () => {
  it("cannot be edited or deleted", () => {
    login("crew", "1234");
    expect(() => db().exec("DELETE FROM audit_log")).toThrow(/append-only/);
    expect(() => db().exec("UPDATE audit_log SET actor = 'x'")).toThrow(/append-only/);
  });
});
