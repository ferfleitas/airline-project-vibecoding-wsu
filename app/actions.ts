"use server";

import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, getCurrentUser, homeFor } from "@/lib/server/auth";
import { canDecide, canEscalate, canRelease, loadModel, notificationsFor } from "@/lib/server/model";
import { addLog, mutate, readState, type User } from "@/lib/server/store";
import { verifyPassword } from "@/lib/server/password";

function safeBack(value: FormDataEntryValue | null, fallback: string): string {
  const path = typeof value === "string" ? value : "";
  return path.startsWith("/") && !path.startsWith("//") ? path : fallback;
}

function flash(back: string, msg: string): never {
  const sep = back.includes("?") ? "&" : "?";
  redirect(`${back}${sep}msg=${encodeURIComponent(msg)}`);
}

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

async function requireSessionUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function login(formData: FormData): Promise<void> {
  const username = text(formData, "username").toLowerCase();
  const password = text(formData, "password");
  const user = readState().users.find((u) => u.username === username);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    redirect("/login?msg=Usuario%20o%20contrase%C3%B1a%20incorrectos");
  }

  const token = randomBytes(24).toString("hex");
  mutate((state) => {
    state.sessions[token] = { userId: user.id, createdAt: new Date().toISOString() };
  });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 8 * 3600,
  });
  redirect(homeFor(user.role));
}

export async function logout(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    mutate((state) => {
      delete state.sessions[token];
    });
  }
  jar.delete(SESSION_COOKIE);
  redirect("/login");
}

/** Approve an option, reject the decision, or (POO only) escalate an AI recommendation to the gerente. */
export async function decide(formData: FormData): Promise<void> {
  const back = safeBack(formData.get("back"), "/");
  const user = await requireSessionUser();
  const decisionId = text(formData, "decisionId");
  const optionId = text(formData, "optionId");
  const comment = text(formData, "comment").slice(0, 500);
  const mode = text(formData, "mode");

  const model = loadModel();
  const decision = model.decisions.find((d) => d.id === decisionId);
  if (!decision) flash(back, "Decisión no encontrada.");

  if (mode === "escalate") {
    if (!canEscalate(user, decision)) flash(back, "No puedes escalar esta decisión.");
    mutate((state) => {
      state.escalations[decision.id] = {
        by: user.name,
        at: new Date().toISOString(),
        reason: comment || "Escalada por POO al gerente.",
      };
      addLog(state, {
        actor: user.name,
        role: user.role,
        action: "Escaló al gerente",
        target: decision.title,
        detail: comment || "Sin comentario",
      });
    });
    revalidatePath("/", "layout");
    flash(back, "Decisión escalada al gerente.");
  }

  if (!canDecide(user, decision)) flash(back, "Esta decisión no está en tu nivel de aprobación o ya fue decidida.");

  if (mode === "reject") {
    mutate((state) => {
      state.decisions[decision.id] = { status: "rechazada", optionId: null, by: user.name, at: new Date().toISOString(), comment };
      addLog(state, { actor: user.name, role: user.role, action: "Rechazó", target: decision.title, detail: comment || "Sin comentario" });
    });
    revalidatePath("/", "layout");
    flash(back, "Decisión rechazada.");
  }

  if (mode === "approve") {
    const option = decision.options.find((o) => o.id === optionId);
    if (!option) flash(back, "Elige una opción.");
    if (option.effectiveBlocked) flash(back, "La opción está bloqueada. Solo el gerente puede liberar el bloqueo.");
    mutate((state) => {
      state.decisions[decision.id] = { status: "aprobada", optionId: option.id, by: user.name, at: new Date().toISOString(), comment };
      addLog(state, { actor: user.name, role: user.role, action: "Aprobó opción", target: decision.title, detail: `${option.label}. ${comment}`.trim() });
    });
    revalidatePath("/", "layout");
    flash(back, "Decisión registrada.");
  }

  flash(back, "Acción no válida.");
}

/** Gerente only: release a hard block on one option, with a written reason. */
export async function releaseBlock(formData: FormData): Promise<void> {
  const back = safeBack(formData.get("back"), "/gerente");
  const user = await requireSessionUser();
  if (!canRelease(user)) flash(back, "Solo el gerente puede liberar bloqueos.");

  const decisionId = text(formData, "decisionId");
  const optionId = text(formData, "optionId");
  const reason = text(formData, "reason").slice(0, 500);
  if (!reason) flash(back, "Escribe el motivo del bloqueo liberado.");

  const model = loadModel();
  const decision = model.decisions.find((d) => d.id === decisionId);
  const option = decision?.options.find((o) => o.id === optionId);
  if (!decision || !option) flash(back, "Opción no encontrada.");
  if (!option.blocked) flash(back, "Esta opción no tiene bloqueo.");

  mutate((state) => {
    state.releases[`${decision.id}:${option.id}`] = { by: user.name, at: new Date().toISOString(), reason };
    addLog(state, { actor: user.name, role: user.role, action: "Liberó bloqueo", target: `${decision.title} → ${option.label}`, detail: reason });
  });
  revalidatePath("/", "layout");
  flash(back, "Bloqueo liberado. La opción ya puede elegirse.");
}

/** Maintenance (or gerente): clear a departure block after inspection. */
export async function clearAircraft(formData: FormData): Promise<void> {
  const back = safeBack(formData.get("back"), "/mantenimiento");
  const user = await requireSessionUser();
  if (user.role !== "maintenance" && user.role !== "admin") flash(back, "Sin permiso para liberar aviones.");

  const aircraftId = text(formData, "aircraftId");
  const reason = text(formData, "reason").slice(0, 500);
  if (!reason) flash(back, "Escribe la inspección realizada.");

  const model = loadModel();
  const plane = model.aircraft.find((a) => a.aircraftId === aircraftId);
  if (!plane || !plane.blocked) flash(back, "Ese avión no está bloqueado.");

  mutate((state) => {
    state.aircraftCleared[aircraftId] = { by: user.name, at: new Date().toISOString(), reason };
    addLog(state, { actor: user.name, role: user.role, action: "Liberó despacho", target: aircraftId, detail: reason });
  });
  revalidatePath("/", "layout");
  flash(back, `${aircraftId} liberado para despacho.`);
}

export async function markRead(formData: FormData): Promise<void> {
  const user = await requireSessionUser();
  const id = text(formData, "notificationId");
  if (!id) return;
  mutate((state) => {
    const list = new Set(state.readNotifications[user.id] ?? []);
    list.add(id);
    state.readNotifications[user.id] = [...list];
  });
  revalidatePath("/", "layout");
}

export async function markAllRead(formData: FormData): Promise<void> {
  const back = safeBack(formData.get("back"), "/");
  const user = await requireSessionUser();
  const ids = notificationsFor(loadModel(), user).map((n) => n.id);
  mutate((state) => {
    state.readNotifications[user.id] = [...new Set([...(state.readNotifications[user.id] ?? []), ...ids])];
  });
  revalidatePath("/", "layout");
  flash(back, "Avisos marcados como leídos.");
}

/** Gerente only: clear decisions, releases and clearances to replay the exercise. Users and log stay. */
export async function resetScenario(formData: FormData): Promise<void> {
  const back = safeBack(formData.get("back"), "/gerente");
  const user = await requireSessionUser();
  if (user.role !== "admin") flash(back, "Solo el gerente puede reiniciar el escenario.");
  mutate((state) => {
    state.decisions = {};
    state.escalations = {};
    state.releases = {};
    state.aircraftCleared = {};
    state.readNotifications = {};
    addLog(state, { actor: user.name, role: user.role, action: "Reinició el escenario", target: "MCI ground stop", detail: "Decisiones, liberaciones y avisos borrados." });
  });
  revalidatePath("/", "layout");
  flash(back, "Escenario reiniciado.");
}
