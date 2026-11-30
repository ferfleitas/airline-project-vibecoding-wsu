"use server";

import { requireUser } from "@/lib/server/auth";
import { checked, finish, text } from "@/lib/server/forms";
import * as users from "@/lib/server/services/users";

function profile(formData: FormData) {
  return {
    name: text(formData, "name"),
    title: text(formData, "title"),
    departmentId: text(formData, "departmentId"),
    level: text(formData, "level"),
  };
}

export async function createUser(formData: FormData): Promise<void> {
  const actor = await requireUser();
  finish(formData, users.createUser(actor, { username: text(formData, "username"), ...profile(formData) }, text(formData, "password")));
}

export async function updateUser(formData: FormData): Promise<void> {
  const actor = await requireUser();
  finish(formData, users.updateUser(actor, text(formData, "userId"), { ...profile(formData), active: checked(formData, "active") }));
}

export async function resetPassword(formData: FormData): Promise<void> {
  const actor = await requireUser();
  finish(formData, users.resetPassword(actor, text(formData, "userId"), text(formData, "password")));
}
