import { getCurrentUser } from "@/lib/server/auth";
import { loadModel } from "@/lib/server/model";
import { buildReport, reportToMarkdown } from "@/lib/server/report";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response("No autorizado", { status: 401 });
  if (user.role !== "admin" && user.role !== "poo" && user.role !== "maintenance") {
    return new Response("Sin permiso", { status: 403 });
  }
  const md = reportToMarkdown(buildReport(loadModel(), user), user);
  return new Response(md, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="reporte-${user.role}.md"`,
    },
  });
}
