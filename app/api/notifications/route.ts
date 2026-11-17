import { listNotifications } from "@/lib/notifications";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET() {
  try {
    return Response.json({ items: listNotifications() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Notifications could not be read";
    return Response.json({ error: message }, { status: 500 });
  }
}
