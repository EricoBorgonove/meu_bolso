import "server-only";
import { cookies, headers as requestHeaders } from "next/headers";
import { redirect } from "next/navigation";

export const sessionCookieName = "mb_session";
/** Sessão do administrador, separada da dos usuários. */
export const adminCookieName = "mb_admin";

export class ApiUnavailable extends Error {
  constructor() {
    super("Serviço temporariamente indisponível.");
  }
}

/**
 * IP do visitante, para a API limitar tentativas de login. O proxy reverso (Traefik ou nginx)
 * define X-Real-IP ou acrescenta o IP ao fim de X-Forwarded-For; o último item é o que ele viu.
 */
async function clientIp() {
  const incoming = await requestHeaders();
  const ip = incoming.get("x-real-ip") ?? incoming.get("x-forwarded-for")?.split(",").at(-1);
  return ip?.trim().replace(/^::ffff:/, "").slice(0, 64) || null;
}

export async function apiRequest(
  path: string,
  body?: Record<string, string | boolean | null>,
  method: "GET" | "POST" | "PATCH" | "DELETE" = body ? "POST" : "GET",
) {
  const url = process.env.INTERNAL_API_URL;
  if (!url) throw new ApiUnavailable();
  const store = await cookies();
  const headers = new Headers({ accept: "application/json" });
  const forwarded = [sessionCookieName, adminCookieName]
    .map((name) => [name, store.get(name)?.value] as const)
    .filter(([, value]) => value && /^[\w.-]+$/.test(value))
    .map(([name, value]) => `${name}=${value}`);
  if (forwarded.length) headers.set("cookie", forwarded.join("; "));
  if (body) headers.set("content-type", "application/json");
  const ip = await clientIp();
  if (ip) headers.set("x-client-ip", ip);
  const agent = (await requestHeaders()).get("user-agent");
  if (agent) headers.set("x-client-user-agent", agent.slice(0, 300));

  try {
    const response = await fetch(new URL(path, url), {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8_000),
    });
    if (response.status >= 500) throw new ApiUnavailable();
    return response;
  } catch {
    throw new ApiUnavailable();
  }
}

export async function getPrivateData<T>(path: string): Promise<T> {
  const data = await findPrivateData<T>(path);
  if (data === null) throw new ApiUnavailable();
  return data;
}

/** Como getPrivateData, mas devolve null quando a API responde 404. */
export async function findPrivateData<T>(path: string): Promise<T | null> {
  if (!(await cookies()).has(sessionCookieName)) redirect("/auth/login");
  const response = await apiRequest(path);
  if (response.status === 401) redirect("/auth/login");
  if (response.status === 404) return null;
  if (!response.ok) throw new ApiUnavailable();
  return response.json() as Promise<T>;
}

/** Copia para o navegador o cookie de sessão que a API definiu (o do usuário ou o do administrador). */
export async function forwardSessionCookie(response: Response, name = sessionCookieName) {
  const cookie = response.headers.getSetCookie().find((value) => value.startsWith(`${name}=`));
  const token = cookie?.match(/^[\w]+=([\w.-]*);/)?.[1];
  const maxAge = cookie?.match(/;\s*Max-Age=(\d+)(?:;|$)/i)?.[1];
  if (token === undefined || maxAge === undefined) throw new ApiUnavailable();
  (await cookies()).set(name, token, {
    maxAge: Number(maxAge),
    httpOnly: true,
    sameSite: name === adminCookieName ? "strict" : "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
}
