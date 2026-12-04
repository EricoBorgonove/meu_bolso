import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ApiUnavailable, adminCookieName, apiRequest } from "@/lib/api";

/** Ficha entre a senha e o código do autenticador; vale 5 minutos e só nas telas /admin. */
export const adminTicketCookieName = "mb_admin_mfa";
const secure = process.env.NODE_ENV === "production";

export async function setAdminTicket(ticket: string) {
  (await cookies()).set(adminTicketCookieName, ticket, { httpOnly: true, sameSite: "strict", secure, path: "/admin", maxAge: 300 });
}

export async function readAdminTicket() {
  return (await cookies()).get(adminTicketCookieName)?.value ?? null;
}

export async function clearAdminCookies() {
  const store = await cookies();
  store.set(adminTicketCookieName, "", { httpOnly: true, sameSite: "strict", secure, path: "/admin", maxAge: 0 });
  store.set(adminCookieName, "", { httpOnly: true, sameSite: "strict", secure, path: "/", maxAge: 0 });
}

/** Dados do painel. Sem sessão de administrador válida, volta para o login. */
export async function getAdminData<T>(path: string): Promise<T> {
  if (!(await cookies()).has(adminCookieName)) redirect("/auth/login");
  const response = await apiRequest(path);
  if (response.status === 401) redirect("/auth/login");
  if (response.status === 404) notFound();
  if (!response.ok) throw new ApiUnavailable();
  return response.json() as Promise<T>;
}

/** Se o navegador tem uma sessão de administrador válida. */
export async function hasAdminSession() {
  if (!(await cookies()).has(adminCookieName)) return false;
  const response = await apiRequest("/v1/admin/session").catch(() => null);
  return Boolean(response?.ok);
}
