import { beforeEach, describe, expect, it } from "vitest";
import { compareOptions } from "../lib/comparison";
import { DEPARTMENTS, agentName } from "../lib/engine/catalog";
import { closeDb } from "../lib/server/db";
import { missionFor } from "../lib/server/missions";
import { loadModel } from "../lib/server/model";
import * as repo from "../lib/server/repo";
import { saveAgent } from "../lib/server/services/settings";
import { defaultAgentSettings } from "../lib/engine/settings";

beforeEach(() => closeDb());

const view = (id: string) => loadModel().decisions.find((d) => d.id === id)!;
const compare = (id: string) => compareOptions(view(id), agentName);
const ids = (c: ReturnType<typeof compare>) => c.columns.map((col) => col.options.map((o) => o.short).join("+"));

describe("option comparison", () => {
  it("shares one column between options with identical checks, recommendation first", () => {
    const table = compare("dec-a31-airborne");
    expect(ids(table)).toEqual(["OMA+ICT+DSM+TUL", "Continue to MCI and wait for reopening", "Hold and wait for reopening", "STL"]);
    expect(table.rows).toHaveLength(9);
    expect(table.columns[0].tally).toEqual({ ok: 4, risk: 0, unknown: 5, not_viable: 0 });
  });

  it("leaves blocked options out of the table", () => {
    expect(ids(compare("dec-a31-airborne")).join()).not.toMatch(/MDW|DAL|DEN|BWI/);
  });

  it("keeps a different note for each station inside a shared column", () => {
    const table = compare("dec-a31-airborne");
    const weather = table.columns[0].cells[table.rows.findIndex((r) => r.agentId === "weather_atc_feed")]!;
    expect(weather.notes).toHaveLength(4);
  });

  it("does not reorder options when there is no recommendation", () => {
    const decision = view("dec-consolidation");
    expect(compareOptions(decision, agentName).columns.flatMap((c) => c.options.map((o) => o.id))).toEqual(decision.options.map((o) => o.id));
  });

  it("marks a check an agent does not make as missing, not as unknown", () => {
    const table = compare("dec-consolidation");
    expect(table.columns.some((c) => c.cells.includes(null))).toBe(true);
  });

  it("shows no columns when every option is blocked", () => {
    saveAgent(repo.findCredentials("admin")!.user, "safety_agent", { ...defaultAgentSettings("safety_agent"), enabled: false });
    expect(compare("dec-a31-airborne").columns).toHaveLength(0);
  });
});

describe("department missions", () => {
  it("gives every department a question and figures", () => {
    const model = loadModel();
    for (const d of DEPARTMENTS.filter((x) => x.id !== "coo")) {
      const mission = missionFor(d.id, model);
      expect(mission.question, d.id).toMatch(/\?$/);
      expect(mission.figures.length, d.id).toBeGreaterThan(0);
    }
  });

  it("uses scenario figures and says when there is no estimate", () => {
    const finance = missionFor("finance", loadModel()).figures;
    expect(finance[0].value).toBe("$122,952–$179,352");
    expect(finance[2].value).toBe("Not estimated");
    expect(missionFor("operations", loadModel()).figures[0].value).toBe("26");
  });

  it("explains an empty queue for a department that never decides", () => {
    expect(missionFor("weather", loadModel()).note).toMatch(/no decisions/);
    expect(missionFor("crew", loadModel()).note).toBeUndefined();
  });
});
