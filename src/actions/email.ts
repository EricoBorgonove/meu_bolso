"use server";

import { redirect } from "next/navigation";
import { apiRequest } from "@/lib/api";
import { field, mutate } from "@/lib/mutation";
import type { FormState } from "@/types/finance";

const unavailable = "Serviço temporariamente indisponível. Tente novamente.";

/** Reenvia o link de confirmação. Sem sessão, mutate leva para o login. */
export async function resendVerificationAction(): Promise<FormState> {
  return mutate("/v1/auth/email/resend", "POST", {});
}

/** Pede o link de redefinição. A resposta é a mesma exista ou não a conta. */
export async function forgotPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const response = await apiRequest("/v1/auth/password/forgot", { email: field(formData, "email") });
    if (response.ok) return { ok: true };
    const { error } = await response.json().catch(() => ({})) as { error?: string };
    return { error: error ?? unavailable };
  } catch {
    return { error: unavailable };
  }
}

/** Define a nova senha pelo link e volta para o login, onde todas as sessões já foram encerradas. */
export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  if (field(formData, "password") !== field(formData, "confirm")) {
    return { error: "As senhas não coincidem." };
  }
  try {
    const response = await apiRequest("/v1/auth/password/reset", {
      token: field(formData, "token"),
      password: field(formData, "password"),
    });
    if (!response.ok) {
      const { error } = await response.json().catch(() => ({})) as { error?: string };
      return { error: error ?? unavailable };
    }
  } catch {
    return { error: unavailable };
  }
  redirect("/auth/login?senha=redefinida");
}

/** Pede a troca do e-mail principal; o link vai para o novo endereço. */
export async function changeEmailAction(_prev: FormState, formData: FormData): Promise<FormState> {
  return mutate("/v1/auth/email/change", "POST", {
    email: field(formData, "email"),
    password: formData.has("password") ? field(formData, "password") : null,
  });
}

export async function cancelEmailChangeAction(): Promise<FormState> {
  return mutate("/v1/auth/email/change", "DELETE");
}

/** Define ou troca o e-mail secundário; ele fica pendente até a confirmação pelo link. */
export async function setSecondaryEmailAction(_prev: FormState, formData: FormData): Promise<FormState> {
  return mutate("/v1/auth/email/secondary", "POST", {
    email: field(formData, "email"),
    password: formData.has("password") ? field(formData, "password") : null,
  });
}

export async function removeSecondaryEmailAction(): Promise<FormState> {
  return mutate("/v1/auth/email/secondary", "DELETE");
}
