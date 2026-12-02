import { redirect } from "next/navigation";
import { apiRequest } from "@/lib/api";
import { oauthCookieName, setShortCookie } from "@/lib/google";

/** Começa o login com Google: guarda state, nonce e PKCE num cookie curto e vai para o Google. */
export async function GET() {
  let url: string | null = null;
  try {
    const response = await apiRequest("/v1/auth/google/start", {});
    if (response.ok) {
      const start = await response.json() as { url: string; state: string; nonce: string; codeVerifier: string };
      const { state, nonce, codeVerifier } = start;
      await setShortCookie(oauthCookieName, Buffer.from(JSON.stringify({ state, nonce, codeVerifier })).toString("base64url"), 600);
      url = start.url;
    }
  } catch {
    url = null;
  }
  redirect(url ?? "/auth/login?google=erro");
}
