/**
 * Entrada pelo painel de outro site, que já pediu a senha e o código do autenticador. Ele abre
 * /admin/acesso#bilhete; o bilhete vale poucos segundos e uma vez, e só esse site sabe se é válido.
 */
const timeoutMs = 6_000;

/** Origem do site em ADMIN_SITE_URL, ou null: sem ela, essa entrada fica desligada. */
export function adminSiteUrl(env = process.env) {
  const value = env.ADMIN_SITE_URL?.trim();
  if (!value) return null;
  const url = URL.canParse(value) ? new URL(value) : null;
  if (!url || (url.protocol !== "https:" && env.NODE_ENV === "production") || !/^https?:$/.test(url.protocol)) {
    throw new Error("ADMIN_SITE_URL inválido. Use o endereço do site com https://.");
  }
  return url.origin;
}

/** "ok", "refused" (inválido, vencido ou já usado) ou "unavailable" (o site não respondeu). */
export async function checkSiteTicket(siteUrl: string, ticket: string): Promise<"ok" | "refused" | "unavailable"> {
  if (!/^[\w-]{43}$/.test(ticket)) return "refused";
  try {
    const response = await fetch(`${siteUrl}/api/admin/ticket`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ system: "meubolso", ticket }),
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.ok) return (await response.json() as { ok?: unknown }).ok === true ? "ok" : "refused";
    if (response.status === 401) return "refused";
    console.error("Painel do site: a conferência do bilhete respondeu HTTP", response.status);
  } catch (error) {
    console.error("Painel do site indisponível:", error instanceof Error ? error.name : "erro");
  }
  return "unavailable";
}
