/** Helpers shared by server actions. */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Result } from "./services/result";

export function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/** A number field. Empty or non-numeric input becomes NaN so validation rejects it. */
export function num(formData: FormData, key: string): number {
  const value = text(formData, key);
  return value === "" ? NaN : Number(value);
}

export const checked = (formData: FormData, key: string): boolean => formData.get(key) === "on";

/** Return to the page the form came from, showing the result. Only local paths are accepted. */
export function finish(formData: FormData, result: Result): never {
  const raw = text(formData, "back");
  const back = /^\/(?!\/)[A-Za-z0-9_\-./?=&]*$/.test(raw) ? raw : "/";
  revalidatePath("/", "layout");
  const params = new URLSearchParams({ msg: result.message });
  if (!result.ok) params.set("error", "1");
  redirect(`${back}${back.includes("?") ? "&" : "?"}${params}`);
}
