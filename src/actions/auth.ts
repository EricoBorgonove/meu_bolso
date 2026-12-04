"use server";

import { redirect } from "next/navigation";
import { apiRequest, forwardSessionCookie } from "@/lib/api";
import { setAdminTicket } from "@/lib/admin";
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

/**
 * Login pela tela inicial. Para o e-mail do administrador, a API não abre sessão: devolve uma ficha
 * de 5 minutos, guardada num cookie, e o login continua na etapa do código do autenticador.
 */
export async function loginAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  let adminTicket: string | null = null;
  try {
    const response = await apiRequest("/v1/auth/login", authFields(formData));
    const body = await response.json().catch(() => ({})) as { error?: string; admin?: boolean; ticket?: unknown };
    if (!response.ok) return { error: body.error ?? "Não foi possível autenticar." };
    if (body.admin && typeof body.ticket === "string") adminTicket = body.ticket;
    else await forwardSessionCookie(response);
  } catch {
    return { error: "Serviço temporariamente indisponível. Tente novamente." };
  }
  if (adminTicket) {
    await setAdminTicket(adminTicket);
    redirect("/admin/entrar");
  }
  redirect("/dashboard");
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
