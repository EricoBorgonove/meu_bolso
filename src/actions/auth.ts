"use server";

import { redirect } from "next/navigation";
import { apiRequest, forwardSessionCookie } from "@/lib/api";
import { clearCookie, googleTicketCookieName, readTicket } from "@/lib/google";

export type AuthFormState = { error: string } | null;

/** Campos do formulário que a API de autenticação aceita; o aceite vira "true". */
function authFields(formData: FormData) {
  const body: Record<string, string> = {};
  for (const name of ["email", "password", "name", "cpf", "birthDate", "phone", "city", "state"]) {
    if (formData.has(name)) body[name] = String(formData.get(name));
  }
  if (formData.has("acceptTerms")) body.acceptTerms = String(formData.get("acceptTerms") === "on");
  return body;
}

async function authenticate(path: string, formData: FormData): Promise<AuthFormState> {
  return send(path, authFields(formData));
}

/** Envia à API; em caso de sucesso grava o cookie de sessão e vai para o painel. */
async function send(path: string, body: Record<string, string>, after?: () => Promise<void>): Promise<AuthFormState> {
  try {
    const response = await apiRequest(path, body);
    if (!response.ok) {
      const { error } = await response.json() as { error?: string };
      return { error: error ?? "Não foi possível autenticar." };
    }
    await forwardSessionCookie(response);
    await after?.();
  } catch {
    return { error: "Serviço temporariamente indisponível. Tente novamente." };
  }
  redirect("/dashboard");
}

/** Completa o cadastro de quem entrou pelo Google pela primeira vez. */
export async function completeGoogleAction(_prev: AuthFormState, formData: FormData) {
  const ticket = await readTicket();
  if (!ticket) redirect("/auth/login?google=expirou");
  return send("/v1/auth/google/register", { ...authFields(formData), ticket: ticket.ticket }, () => clearCookie(googleTicketCookieName));
}

/** Liga o Google a uma conta existente com o mesmo e-mail, conferindo a senha dela. */
export async function linkGoogleAction(_prev: AuthFormState, formData: FormData) {
  const ticket = await readTicket();
  if (!ticket) redirect("/auth/login?google=expirou");
  return send(
    "/v1/auth/google/link",
    { ticket: ticket.ticket, password: String(formData.get("password") ?? "") },
    () => clearCookie(googleTicketCookieName),
  );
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
