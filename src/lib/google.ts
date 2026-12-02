import "server-only";
import { cookies } from "next/headers";
import { apiRequest } from "@/lib/api";

/** Cookie com state, nonce e verificador PKCE entre a ida ao Google e a volta. */
export const oauthCookieName = "mb_oauth";
/** Cookie com a ficha assinada pela API para completar o cadastro ou ligar a conta. */
export const googleTicketCookieName = "mb_google";

const secure = process.env.NODE_ENV === "production";

export async function setShortCookie(name: string, value: string, maxAge: number) {
  (await cookies()).set(name, value, { httpOnly: true, sameSite: "lax", secure, path: "/auth", maxAge });
}

export async function clearCookie(name: string) {
  (await cookies()).set(name, "", { httpOnly: true, sameSite: "lax", secure, path: "/auth", maxAge: 0 });
}

/** Se a API tem o login com Google configurado. Em caso de falha, esconde o botão. */
export async function googleEnabled() {
  try {
    const response = await apiRequest("/v1/auth/google");
    return response.ok && Boolean(((await response.json()) as { enabled?: boolean }).enabled);
  } catch {
    return false;
  }
}

/** E-mail e nome da ficha, só para exibir. Quem confere a assinatura é a API. */
export async function readTicket() {
  const ticket = (await cookies()).get(googleTicketCookieName)?.value;
  if (!ticket) return null;
  try {
    const payload = JSON.parse(Buffer.from(ticket.split(".")[1], "base64url").toString()) as {
      email?: string; name?: string; purpose?: string;
    };
    return { ticket, email: String(payload.email ?? ""), name: String(payload.name ?? ""), purpose: payload.purpose };
  } catch {
    return null;
  }
}
