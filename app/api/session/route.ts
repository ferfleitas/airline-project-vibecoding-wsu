import { cookies } from "next/headers";
import { SESSION_COOKIE, getSession, toSessionView } from "@/lib/auth/session";
import { readMockState } from "@/lib/mock/store";
import {fail, readObject} from "@/lib/mock/api";
import {} from "@/lib/mock/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Demo login: choose which mock user the session acts as. No password. */
export async function GET() {
  const session = await getSession();
  if (!session) return fail(404, "No active user");
  return Response.json(toSessionView(session, readMockState()));
}

export async function POST(request: Request) {
  const body = await readObject(request);
  const userId = typeof body?.userId === "string" ? body.userId : "";
  const user = readMockState().users.find((item) => item.id === userId && item.active);
  if (!user) return fail(400, "Choose an active demo user");
  const store = await cookies();
  store.set(SESSION_COOKIE, user.id, { path: "/", sameSite: "lax", httpOnly: true, maxAge: 60 * 60 * 24 * 30 });
  return Response.json({ userId: user.id });
}
