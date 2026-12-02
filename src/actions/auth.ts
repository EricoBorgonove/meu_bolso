"use server";

import { redirect } from "next/navigation";
import { apiRequest, forwardSessionCookie } from "@/lib/api";

export type AuthFormState = { error: string } | null;

async function authenticate(path: string, formData: FormData): Promise<AuthFormState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const body: Record<string, string> = { email, password };
  for (const name of ["name", "cpf", "birthDate", "phone", "city", "state"]) {
    if (formData.has(name)) body[name] = String(formData.get(name));
  }
  if (formData.has("acceptTerms")) body.acceptTerms = String(formData.get("acceptTerms") === "on");

  try {
    const response = await apiRequest(path, body);
    if (!response.ok) {
      const { error } = await response.json() as { error?: string };
      return { error: error ?? "Não foi possível autenticar." };
    }
    await forwardSessionCookie(response);
  } catch {
    return { error: "Serviço temporariamente indisponível. Tente novamente." };
  }
  redirect("/dashboard");
}

export async function loginAction(_prev: AuthFormState, formData: FormData) {
  return authenticate("/v1/auth/login", formData);
}

export async function registerAction(_prev: AuthFormState, formData: FormData) {
  if (formData.get("password") !== formData.get("confirm")) {
    return { error: "As senhas não coincidem." };
  }
  return authenticate("/v1/auth/register", formData);
}

export async function logoutAction() {
  const response = await apiRequest("/v1/auth/logout", {});
  await forwardSessionCookie(response);
  redirect("/auth/login");
}
