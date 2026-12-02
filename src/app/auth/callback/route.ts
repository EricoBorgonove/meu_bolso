import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { apiRequest, forwardSessionCookie, sessionCookieName } from "@/lib/api";
import { clearCookie, googleTicketCookieName, oauthCookieName, setShortCookie } from "@/lib/google";

/** Lê o cookie da ida ao Google; null se faltar ou estiver malformado. */
async function readOauthCookie() {
  const raw = (await cookies()).get(oauthCookieName)?.value;
  if (!raw) return null;
  try {
    const value = JSON.parse(Buffer.from(raw, "base64url").toString()) as Record<string, unknown>;
    const { state, nonce, codeVerifier } = value;
    return typeof state === "string" && typeof nonce === "string" && typeof codeVerifier === "string"
      ? { state, nonce, codeVerifier }
      : null;
  } catch {
    return null;
  }
}

/**
 * Volta do Google. Confere o state contra o cookie (contra CSRF) e entrega o código à API, que
 * troca pelo ID token. Conta ligada: entra. Conta nova ou e-mail com senha: segue para o passo
 * seguinte com a ficha assinada pela API.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const saved = await readOauthCookie();
  await clearCookie(oauthCookieName);
  if (params.get("error")) redirect("/auth/login?google=cancelado");
  const code = params.get("code");
  if (!saved || !code || params.get("state") !== saved.state) redirect("/auth/login?google=erro");

  let next = "/auth/login?google=erro";
  try {
    const response = await apiRequest("/v1/auth/google/callback", {
      code, codeVerifier: saved.codeVerifier, nonce: saved.nonce,
    });
    const signedIn = response.headers.getSetCookie().some((value) => value.startsWith(`${sessionCookieName}=`));
    if (response.ok && signedIn) {
      await forwardSessionCookie(response);
      next = "/dashboard";
    } else if (response.ok) {
      const { status, ticket } = await response.json() as { status: string; ticket: string };
      await setShortCookie(googleTicketCookieName, ticket, 15 * 60);
      next = status === "link" ? "/auth/google/vincular" : "/auth/google/completar";
    } else if (response.status === 409) {
      next = "/auth/login?google=em-uso";
    }
  } catch {
    next = "/auth/login?google=erro";
  }
  redirect(next);
}
