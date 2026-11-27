import { guardApi } from "@/lib/auth/guard";
import { ROLES, type MockUser, type Role } from "@/lib/mock/types";
import { readMockState, recordActivity, updateMockState } from "@/lib/mock/store";
import {fail, readObject, errorText} from "@/lib/mock/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function validUser(body: Record<string, unknown>, state: { departments: { id: string }[] }, current?: MockUser): MockUser {
  const text = (key: string, max: number): string => {
    const value = body[key] ?? current?.[key as keyof MockUser];
    if (typeof value !== "string" || value.trim().length === 0) throw new Error(`${key} is required`);
    return value.trim().slice(0, max);
  };
  const role = (body.role ?? current?.role) as Role;
  if (!ROLES.includes(role)) throw new Error("Unknown role");
  const departmentId = (body.departmentId ?? current?.departmentId) as string;
  const allowedDept = departmentId === "all" || state.departments.some((item) => item.id === departmentId);
  if (!allowedDept) throw new Error("Unknown department");
  if ((role === "admin") !== (departmentId === "all")) throw new Error("Administrators belong to all departments; department roles need one department");
  const active = typeof body.active === "boolean" ? body.active : current?.active ?? true;
  return {
    id: current?.id ?? "",
    name: text("name", 80),
    email: text("email", 120),
    title: text("title", 100),
    role,
    departmentId,
    active,
  };
}

export async function GET() {
  const guard = await guardApi("users:manage");
  if (!guard.ok) return guard.response;
  return Response.json({ users: readMockState().users });
}

export async function POST(request: Request) {
  const guard = await guardApi("users:manage");
  if (!guard.ok) return guard.response;
  const body = await readObject(request);
  if (!body) return fail(400, "Send a JSON object");
  try {
    let created: MockUser | undefined;
    updateMockState((state) => {
      const base = validUser(body, state);
      const id = `${base.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "user"}-${globalThis.crypto.randomUUID().slice(0, 4)}`;
      created = { ...base, id };
      state.users.push(created);
      recordActivity(state, { actorId: guard.session.user.id, departmentId: created.departmentId, action: "User created", target: created.name, detail: `${created.role} · ${created.departmentId}` });
    });
    return Response.json({ user: created }, { status: 201 });
  } catch (error) {
    return fail(400, errorText(error, "User could not be created"));
  }
}
