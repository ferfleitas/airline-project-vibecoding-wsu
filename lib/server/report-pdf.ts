import PDFDocument from "pdfkit";
import type { Incident, IncidentReport } from "./incident-report";

const BLUE = "#304CB2";
const INK = "#0B1230";
const MUTED = "#5A607A";
const HAIR = "#D9DDEA";
const TINT = "#F3F5FB";
const SEVERITY: Record<string, string> = { Critical: "#B5122A", High: "#7A5200", Medium: BLUE };

const M = 48; // page margin
const W = 595.28 - M * 2; // content width on A4

/** The built-in PDF fonts only cover Latin-1, so map or drop anything else. */
const clean = (s: string) =>
  s
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/→/g, "->")
    .replace(/≤/g, "<=")
    .replace(/≥/g, ">=")
    .replace(/[–—]/g, "-")
    .replace(/[^\x09\x0A\x20-\x7E -ÿ]/g, "");

type Doc = InstanceType<typeof PDFDocument>;

class Pdf {
  doc: Doc;
  constructor() {
    this.doc = new PDFDocument({ size: "A4", margin: M, bufferPages: true, info: { Title: "Incident report", Author: "Southwest Ops Console" } });
  }

  /** Start a new page unless at least `h` points are still free. */
  ensure(h: number) {
    this.need(h);
  }

  private need(h: number) {
    if (this.doc.y + h > this.doc.page.height - M - 20) this.doc.addPage();
  }

  gap(h = 8) {
    this.doc.y += h;
  }

  h1(text: string, color = INK) {
    this.need(40);
    this.doc.font("Helvetica-Bold").fontSize(20).fillColor(color).text(clean(text), M, this.doc.y, { width: W });
    this.gap(6);
  }

  h2(text: string) {
    this.need(40);
    this.gap(6);
    this.doc.font("Helvetica-Bold").fontSize(13).fillColor(BLUE).text(clean(text), M, this.doc.y, { width: W });
    this.doc.moveTo(M, this.doc.y + 2).lineTo(M + W, this.doc.y + 2).strokeColor(HAIR).lineWidth(1).stroke();
    this.gap(8);
  }

  h3(text: string) {
    this.need(30);
    this.gap(4);
    this.doc.font("Helvetica-Bold").fontSize(10.5).fillColor(INK).text(clean(text), M, this.doc.y, { width: W });
    this.gap(3);
  }

  p(text: string, o: { color?: string; size?: number; bold?: boolean } = {}) {
    const t = clean(text);
    this.doc.font(o.bold ? "Helvetica-Bold" : "Helvetica").fontSize(o.size ?? 10);
    this.need(this.doc.heightOfString(t, { width: W }) + 2);
    this.doc.fillColor(o.color ?? INK).text(t, M, this.doc.y, { width: W });
    this.gap(3);
  }

  kv(label: string, value: string) {
    const v = clean(value || "-");
    this.doc.font("Helvetica").fontSize(10);
    const h = Math.max(this.doc.heightOfString(v, { width: W - 120 }), 12);
    this.need(h + 2);
    const y = this.doc.y;
    this.doc.font("Helvetica-Bold").fillColor(MUTED).fontSize(9).text(clean(label), M, y, { width: 112 });
    this.doc.font("Helvetica").fontSize(10).fillColor(INK).text(v, M + 120, y, { width: W - 120 });
    this.doc.y = y + h + 3;
  }

  bullets(items: string[]) {
    for (const item of items) {
      const t = clean(item);
      this.doc.font("Helvetica").fontSize(10);
      const h = this.doc.heightOfString(t, { width: W - 14 });
      this.need(h + 2);
      const y = this.doc.y;
      this.doc.fillColor(BLUE).text("-", M + 2, y, { width: 10 });
      this.doc.fillColor(INK).text(t, M + 14, y, { width: W - 14 });
      this.doc.y = y + h + 2;
    }
  }

  table(head: string[], widths: number[], rows: string[][]) {
    if (rows.length === 0) return this.p("None.", { color: MUTED });
    const total = widths.reduce((a, b) => a + b, 0);
    const scale = W / total;
    const w = widths.map((x) => x * scale);
    const rowHeight = (cells: string[], bold: boolean) => {
      this.doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(8.5);
      return Math.max(...cells.map((c, i) => this.doc.heightOfString(clean(c), { width: w[i] - 8 }))) + 8;
    };
    const draw = (cells: string[], bold: boolean, fill: string | null) => {
      const h = rowHeight(cells, bold);
      this.need(h);
      const y = this.doc.y;
      if (fill) this.doc.rect(M, y, W, h).fill(fill);
      let x = M;
      cells.forEach((c, i) => {
        this.doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(8.5).fillColor(bold ? MUTED : INK).text(clean(c), x + 4, y + 4, { width: w[i] - 8 });
        x += w[i];
      });
      this.doc.moveTo(M, y + h).lineTo(M + W, y + h).strokeColor(HAIR).lineWidth(0.5).stroke();
      this.doc.y = y + h;
    };
    draw(head, true, TINT);
    for (const r of rows) draw(r, false, null);
    this.gap(6);
  }

  chip(text: string, color: string) {
    this.doc.font("Helvetica-Bold").fontSize(8);
    const w = this.doc.widthOfString(clean(text).toUpperCase()) + 12;
    return { w, draw: (x: number, y: number) => {
      this.doc.roundedRect(x, y, w, 14, 7).fill(color);
      this.doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(8).text(clean(text).toUpperCase(), x + 6, y + 3.5, { width: w, lineBreak: false });
    } };
  }

  footers(label: string) {
    const range = this.doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      this.doc.switchToPage(i);
      const b = this.doc.page.margins.bottom;
      this.doc.page.margins.bottom = 0;
      this.doc.font("Helvetica").fontSize(8).fillColor(MUTED).text(clean(`${label}  |  Synthetic exercise data. Agents are simulated and only recommend; people decide.`), M, this.doc.page.height - 32, { width: W - 60, lineBreak: false });
      this.doc.text(`Page ${i + 1} of ${range.count}`, M + W - 60, this.doc.page.height - 32, { width: 60, align: "right", lineBreak: false });
      this.doc.page.margins.bottom = b;
    }
  }
}

function renderIncident(pdf: Pdf, x: Incident) {
  const doc = pdf.doc;
  pdf.ensure(330);
  if (x.number > 1 && doc.y > M + 5) {
    pdf.gap(14);
    doc.moveTo(M, doc.y).lineTo(M + W, doc.y).strokeColor(BLUE).lineWidth(1.5).stroke();
    pdf.gap(14);
  }
  // Header: number, severity chip, level chip, state chip.
  const y = doc.y;
  const chips = [pdf.chip(x.severity, SEVERITY[x.severity] ?? BLUE), pdf.chip(x.level, MUTED), pdf.chip(x.status, x.status === "Open" ? "#7A5200" : "#0A7A1F")];
  let cx = M;
  for (const c of chips) {
    c.draw(cx, y);
    cx += c.w + 6;
  }
  doc.y = y + 22;
  pdf.h1(`${x.number}. ${x.title}`);
  pdf.kv("Raised by", `${x.raisedBy} (${x.department})`);

  pdf.h2("What happened");
  pdf.p(x.detail);

  pdf.h2("Possible solution");
  pdf.p(x.solution, { bold: true });

  pdf.h2("What is involved");
  pdf.h3("Agents");
  pdf.table(["Agent", "Role"], [1, 2], x.involved.agents.map((a) => [a.name, a.role]));
  pdf.h3("Departments");
  pdf.p(x.involved.departments.join(", "));
  if (x.involved.apps.length) {
    pdf.h3(`Apps connected to ${x.raisedBy}`);
    pdf.table(["App", "Status"], [2, 1], x.involved.apps.map((a) => [a.name, a.status]));
  }
  if (x.involved.aircraft.length) {
    pdf.h3("Aircraft");
    pdf.table(["Aircraft", "Type", "Maintenance deadline", "State"], [1, 1.2, 1.6, 2.4], x.involved.aircraft.map((a) => [a.id, a.type, a.deadline, a.state]));
  }
  if (x.involved.flights.length) {
    pdf.h3("Flights");
    pdf.table(["Flight", "Aircraft", "To", "Departs", "Pax", "Crew", "Importance", "State"], [0.8, 1, 0.7, 1.1, 0.7, 0.8, 1.3, 1.8], x.involved.flights.map((f) => [`#${f.number}`, f.aircraft, f.destination, f.departs, String(f.passengers), f.crew, f.importance, f.state]));
  }
  if (x.involved.crews.length) pdf.p(`Crews named: ${x.involved.crews.join(", ")}.`, { color: MUTED });

  pdf.h2("Decision");
  if (!x.decision) {
    pdf.p("No decision is attached to this problem. The agent's possible solution above is the proposed way forward.", { color: MUTED });
    return;
  }
  const d = x.decision;
  pdf.p(d.title, { bold: true });
  pdf.p(d.summary);
  pdf.kv("Who decides", d.decides);
  pdf.kv("Status", d.status);
  pdf.kv("Agent recommends", `${d.recommended} (confidence ${d.confidence})`);
  pdf.kv("Deadline", d.deadline);
  pdf.kv("Outcome", d.outcome);
  pdf.h3("Options considered");
  pdf.table(
    ["Option", "Figures", "Cost", "State"],
    [2.2, 1.3, 2, 1.8],
    d.options.map((o) => [`${o.label}\n${o.detail}`, o.figures, o.cost, o.reason ? `${o.state}: ${o.reason}` : o.state]),
  );
  if (d.assumptions.length) {
    pdf.h3("Assumptions and conflicting data");
    pdf.bullets(d.assumptions);
  }
}

export function renderPdf(r: IncidentReport): Promise<Buffer> {
  const pdf = new Pdf();
  const doc = pdf.doc;
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => doc.on("end", () => resolve(Buffer.concat(chunks))));

  // Cover and summary
  doc.rect(0, 0, 595.28, 150).fill("#111B40");
  doc.font("Helvetica").fontSize(9).fillColor("#BCC7FF").text("SOUTHWEST OPS CONSOLE  |  INCIDENT REPORT", M, 48, { width: W });
  doc.font("Helvetica-Bold").fontSize(24).fillColor("#FFFFFF").text(clean(r.title), M, 68, { width: W });
  doc.font("Helvetica").fontSize(10).fillColor("#D5DAEE").text(clean(`${r.scope}  |  ${r.clock}  |  Generated ${r.generatedAt.replace("T", " ").slice(0, 16)} UTC  |  For ${r.preparedFor}`), M, 118, { width: W });
  doc.y = 175;

  const s = r.summary;
  pdf.h2("Summary");
  pdf.table(
    ["Open problems", "Critical", "Open decisions", "Aircraft blocked", "Agents online"],
    [1, 1, 1, 1, 1],
    [[String(s.open), String(s.critical), String(s.decisionsOpen), String(s.aircraftBlocked), `${s.agentsOnline} of ${s.agentsTotal}`]],
  );

  pdf.h2("Problems at a glance");
  pdf.table(
    ["#", "Severity", "Problem", "Level", "State", "Decision"],
    [0.4, 1, 3.6, 1.2, 0.9, 1.7],
    r.incidents.map((x) => [String(x.number), x.severity, x.title, x.level, x.status, x.decision ? x.decision.status : "None needed"]),
  );

  for (const x of r.incidents) renderIncident(pdf, x);

  if (r.otherDecisions.length || r.aircraft.length || r.agents.length || r.indicators.length || r.audit.length) {
    doc.addPage();
    pdf.h1("Context");
    if (r.otherDecisions.length) {
      pdf.h2("Other suggestions not tied to a problem");
      pdf.table(["Suggestion", "Decides", "State", "Agent recommends"], [3, 1.4, 1, 2.4], r.otherDecisions.map((d) => [d.title, d.decides, d.status, d.recommended]));
    }
    if (r.aircraft.length) {
      pdf.h2("Maintenance-critical aircraft");
      pdf.table(["Aircraft", "Type", "Deadline", "State"], [1, 1.2, 1.6, 2.6], r.aircraft.map((a) => [a.id, a.type, a.deadline, a.state]));
    }
    if (r.agents.length) {
      pdf.h2("Agents");
      pdf.table(["Agent", "Status", "Notes"], [2, 1, 4], r.agents.map((a) => [a.name, a.status, a.notes || "-"]));
    }
    if (r.indicators.length) {
      pdf.h2("Network numbers");
      pdf.table(["Indicator", "Value"], [4, 1.5], r.indicators.map((i) => [i.label, i.value]));
    }
    if (r.audit.length) {
      pdf.h2("Latest actions (audit log)");
      pdf.table(["Time", "Person", "Action", "Target", "Detail"], [1.5, 1.2, 1.6, 1.6, 2.6], r.audit.map((a) => [a.at.replace("T", " ").slice(0, 16), a.actor, a.action, a.target, a.detail || "-"]));
    }
  }

  pdf.footers(`${r.title} - ${r.scope}`);
  doc.end();
  return done;
}
