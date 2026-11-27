import { guardApi } from "@/lib/auth/guard";
import type { MockUser, Role } from "@/lib/mock/types";
import { recordActivity, updateMockState } from "@/lib/mock/store";
import {fail, readObject, errorText} from "@/lib/mock/api";
import { ROLES } from "@/lib/mock/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(request: Request, context: Ctx) {
  const guard = await guardApi("users:manage");
  if (!guard.ok) return guard.response;
  const { id } = await context.params;
  const body = await readObject(request);
  if (!body) return fail(400, "Send a JSON object");
  try {
    let updated: MockUser | undefined;
    updateMockState((state) => {
      const index = state.users.findIndex((user) => user.id === id);
      if (index < 0) throw new Error("That user does not exist");
      const current = state.users[index];
      const role = (body.role ?? current.role) as Role;
      if (!ROLES.includes(role)) throw new Error("Unknown role");
      const departmentId = (body.departmentId ?? current.departmentId) as string;
      if ((role === "admin") !== (departmentId === "all")) throw new Error("Administrators belong to all departments; department roles need one department");
      const active = typeof body.active === "boolean" ? body.active : current.active;
      const activeAdmins = state.users.filter((user) => user.active && user.role === "admin" && user.id !== id).length;
      if (current.role === "admin" && (!active || role !== "admin") && activeAdmins === 0) {
        throw new Error("At least one active administrator must remain");
      }
      if (id === guard.session.user.id && !active) throw new Error("You cannot disable the user you are signed in as");
      updated = {
        ...current,
        name: typeof body.name === "string" && body.name.trim() ? body.name.trim().slice(0, 80) : current.name,
        email: typeof body.email === "string" && body.email.trim() ? body.email.trim().slice(0, 120) : current.email,
        title: typeof body.title === "string" && body.title.trim() ? body.title.trim().slice(0, 100) : current.title,
        role,
        departmentId,
        active,
      };
      state.users[index] = updated;
      recordActivity(state, { actorId: guard.session.user.id, departmentId: updated.departmentId, action: active ? "User updated" : "User disabled", target: updated.name, detail: `${updated.role} · ${updated.departmentId}` });
    });
    return Response.json({ user: updated });
  } catch (error) {
    return fail(400, errorText(error, "User could not be updated"));
  }
}
