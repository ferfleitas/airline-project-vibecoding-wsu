import { beforeEach, describe, expect, it } from "vitest";
import { closeDb } from "../lib/server/db";
import { buildIncidentReport } from "../lib/server/incident-report";
import { loadModel } from "../lib/server/model";
import * as repo from "../lib/server/repo";
import { renderPdf } from "../lib/server/report-pdf";

const user = (name: string) => repo.findCredentials(name)!.user;

beforeEach(() => closeDb());

describe("incident report", () => {
  it("lists every problem with its solution, involved parties and options", () => {
    const report = buildIncidentReport(loadModel(), user("admin"));
    const a31 = report.incidents.find((i) => i.decision?.title.startsWith("A31 airborne"))!;
    expect(a31.solution).not.toBe("");
    expect(a31.involved.agents.length).toBeGreaterThan(3);
    expect(a31.involved.flights.some((f) => f.aircraft === "A31")).toBe(true);
    expect(a31.decision!.options.some((o) => o.state === "Blocked")).toBe(true);
    expect(a31.decision!.options.filter((o) => o.state === "Recommended")).toHaveLength(1);
  });

  it("shows a department only the problems it can see", () => {
    const all = buildIncidentReport(loadModel(), user("admin")).incidents.length;
    const crew = buildIncidentReport(loadModel(), user("crew")).incidents;
    expect(crew.length).toBeLessThan(all);
    expect(crew.length).toBeGreaterThan(0);
  });

  it("can be limited to one problem", () => {
    const first = buildIncidentReport(loadModel(), user("admin")).incidents[0];
    const one = buildIncidentReport(loadModel(), user("admin"), first.id);
    expect(one.incidents).toHaveLength(1);
    expect(one.audit).toHaveLength(0);
  });

  it("renders a real PDF", async () => {
    const pdf = await renderPdf(buildIncidentReport(loadModel(), user("admin")));
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(10_000);
  });
});
