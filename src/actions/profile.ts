"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { FormState } from "@/types/finance";
import { sessionCookieName } from "@/lib/api";
import { field, mutate, resourcePath } from "@/lib/mutation";

export async function updateProfileAction(_prev: FormState, formData: FormData) {
  return mutate("/v1/auth/me", "PATCH", {
    name: field(formData, "name"),
    phone: field(formData, "phone"),
    city: field(formData, "city"),
    state: field(formData, "state"),
  });
}

export async function revokeSessionAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/auth/sessions", formData), "DELETE");
}

export async function revokeOtherSessionsAction() {
  return mutate("/v1/auth/sessions?scope=others", "DELETE");
}

export async function changePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  if (field(formData, "newPassword") !== field(formData, "confirm")) {
    return { error: "As senhas novas não coincidem." };
  }
  return mutate("/v1/auth/password", "POST", {
    currentPassword: formData.has("currentPassword") ? field(formData, "currentPassword") : null,
    newPassword: field(formData, "newPassword"),
  });
}

/** Exclui a conta e todos os dados; em seguida apaga o cookie e volta para o login. */
export async function deleteMyAccountAction(_prev: FormState, formData: FormData): Promise<FormState> {
  if (formData.get("understood") !== "on") {
    return { error: "Marque a confirmação para excluir a conta." };
  }
  const result = await mutate("/v1/auth/me", "DELETE", formData.has("password")
    ? { password: field(formData, "password") }
    : { confirm: field(formData, "confirm") });
  if (!result || "error" in result) return result;
  (await cookies()).delete(sessionCookieName);
  redirect("/auth/login?conta=excluida");
}

export async function unlinkGoogleAction() {
  return mutate("/v1/auth/google", "DELETE");
}
