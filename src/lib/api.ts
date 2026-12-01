import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const sessionCookieName = "mb_session";

export class ApiUnavailable extends Error {
  constructor() {
    super("Serviço temporariamente indisponível.");
  }
}

export async function apiRequest(
  path: string,
  body?: Record<string, string | null>,
  method: "GET" | "POST" | "PATCH" | "DELETE" = body ? "POST" : "GET",
) {
  const url = process.env.INTERNAL_API_URL;
  if (!url) throw new ApiUnavailable();
  const token = (await cookies()).get(sessionCookieName)?.value;
  const headers = new Headers({ accept: "application/json" });
  if (token && /^[\w.-]+$/.test(token)) headers.set("cookie", `${sessionCookieName}=${token}`);
  if (body) headers.set("content-type", "application/json");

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

export async function forwardSessionCookie(response: Response) {
  const cookie = response.headers.getSetCookie().find((value) => value.startsWith(`${sessionCookieName}=`));
  const token = cookie?.match(/^mb_session=([\w.-]*);/)?.[1];
  const maxAge = cookie?.match(/;\s*Max-Age=(\d+)(?:;|$)/i)?.[1];
  if (token === undefined || maxAge === undefined) throw new ApiUnavailable();
  (await cookies()).set(sessionCookieName, token, {
    maxAge: Number(maxAge),
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
}
