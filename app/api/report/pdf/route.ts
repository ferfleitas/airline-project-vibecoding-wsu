import { getCurrentUser } from "@/lib/server/auth";
import { buildIncidentReport } from "@/lib/server/incident-report";
import { loadModel } from "@/lib/server/model";
import { has } from "@/lib/server/permissions";
import { renderPdf } from "@/lib/server/report-pdf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in first.", { status: 401 });
  const model = loadModel();
  if (!has(user, model.permissions, "report.download")) return new Response("Not allowed.", { status: 403 });

  const issue = new URL(request.url).searchParams.get("issue") ?? undefined;
  const report = buildIncidentReport(model, user, issue);
  if (issue && report.incidents.length === 0) return new Response("Problem not found.", { status: 404 });

  const pdf = await renderPdf(report);
  const name = issue ? `problem-${issue.replace(/[^\w-]+/g, "-").slice(0, 40)}` : `incident-report-${user.departmentId}`;
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}.pdf"` },
  });
}
