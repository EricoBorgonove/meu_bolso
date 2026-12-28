"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminCookieName, apiRequest, forwardSessionCookie } from "@/lib/api";
import { adminTicketCookieName, clearAdminCookies, readAdminTicket } from "@/lib/admin";
import { field } from "@/lib/mutation";
import type { FormState } from "@/types/finance";

const unavailable = "Serviço temporariamente indisponível. Tente novamente.";

/** Segunda etapa do login do administrador: o código de 6 dígitos do aplicativo autenticador. */
export async function adminTotpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ticket = await readAdminTicket();
  if (!ticket) redirect("/auth/login?admin=expirou");
  try {
    const response = await apiRequest("/v1/admin/login/totp", { ticket, code: field(formData, "code") });
    if (!response.ok) {
      const { error } = await response.json().catch(() => ({})) as { error?: string };
      return { error: error ?? unavailable };
    }
    await forwardSessionCookie(response, adminCookieName);
    (await cookies()).set(adminTicketCookieName, "", { path: "/admin", maxAge: 0 });
  } catch {
    return { error: unavailable };
  }
  redirect("/admin");
}

/** Entrada pelo painel do site, com o bilhete que ele criou. */
export async function adminSiteAction(ticket: string): Promise<{ error: string }> {
  try {
    const response = await apiRequest("/v1/admin/login/site", { ticket: String(ticket) });
    if (!response.ok) {
      const { error } = await response.json().catch(() => ({})) as { error?: string };
      return { error: error ?? unavailable };
    }
    await forwardSessionCookie(response, adminCookieName);
  } catch {
    return { error: unavailable };
  }
  redirect("/admin");
}

export async function adminLogoutAction() {
  const response = await apiRequest("/v1/admin/logout", {}).catch(() => null);
  const { returnTo } = response?.status === 200 ? await response.json() as { returnTo?: string } : {};
  await clearAdminCookies();
  redirect(returnTo ?? "/auth/login");
}

/** Ação do painel numa conta; sem sessão de administrador, volta para o login. */
async function adminMutate(path: string, method: "POST" | "DELETE", body?: Record<string, string>): Promise<FormState> {
  if (!(await cookies()).has(adminCookieName)) redirect("/auth/login");
  let response: Response;
  try {
    response = await apiRequest(path, body, method);
  } catch {
    return { error: unavailable };
  }
  if (response.status === 401) redirect("/auth/login");
  if (!response.ok) {
    const { error } = await response.json().catch(() => ({})) as { error?: string };
    return { error: error ?? unavailable };
  }
  revalidatePath("/admin", "layout");
  return { ok: true };
}

function userPath(formData: FormData, action: string) {
  const id = field(formData, "id");
  return /^[0-9a-f-]{36}$/i.test(id) ? `/v1/admin/users/${id}${action}` : null;
}

export async function blockUserAction(_prev: FormState, formData: FormData) {
  const path = userPath(formData, "/block");
  return path ? adminMutate(path, "POST", { reason: field(formData, "reason") }) : { error: "Conta inválida." };
}

export async function unblockUserAction(_prev: FormState, formData: FormData) {
  const path = userPath(formData, "/unblock");
  return path ? adminMutate(path, "POST", {}) : { error: "Conta inválida." };
}

export async function revokeUserSessionsAction(_prev: FormState, formData: FormData) {
  const path = userPath(formData, "/sessions");
  return path ? adminMutate(path, "DELETE") : { error: "Conta inválida." };
}

export async function resendUserVerificationAction(_prev: FormState, formData: FormData) {
  const path = userPath(formData, "/resend-verification");
  return path ? adminMutate(path, "POST", {}) : { error: "Conta inválida." };
}
