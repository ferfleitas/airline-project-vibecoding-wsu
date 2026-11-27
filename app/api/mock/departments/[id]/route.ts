import { guardApi } from "@/lib/auth/guard";
import { recordActivity, updateMockState } from "@/lib/mock/store";
import {fail, readObject, errorText} from "@/lib/mock/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(request: Request, context: Ctx) {
  const guard = await guardApi("departments:manage");
  if (!guard.ok) return guard.response;
  const { id } = await context.params;
  const body = await readObject(request);
  if (!body) return fail(400, "Send a JSON object");
  try {
    let updated: unknown;
    updateMockState((state) => {
      const department = state.departments.find((item) => item.id === id);
      if (!department) throw new Error("That department does not exist");
      if (typeof body.name === "string" && body.name.trim()) department.name = body.name.trim().slice(0, 80);
      if (typeof body.description === "string") department.description = body.description.trim().slice(0, 200);
      if (typeof body.active === "boolean") department.active = body.active;
      updated = department;
      recordActivity(state, { actorId: guard.session.user.id, departmentId: id, action: "Department updated", target: department.name, detail: department.active ? "Active" : "Inactive" });
    });
    return Response.json({ department: updated });
  } catch (error) {
    return fail(400, errorText(error, "Department could not be updated"));
  }
}
