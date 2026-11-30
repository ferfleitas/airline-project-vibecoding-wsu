import { getCurrentUser } from "@/lib/server/auth";
import { loadModel } from "@/lib/server/model";
import { has } from "@/lib/server/permissions";
import { buildReport, reportToMarkdown } from "@/lib/server/report";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in first.", { status: 401 });
  const model = loadModel();
  if (!has(user, model.permissions, "report.download")) return new Response("Not allowed.", { status: 403 });
  return new Response(reportToMarkdown(buildReport(model, user), user), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="report-${user.departmentId}.md"`,
    },
  });
}
