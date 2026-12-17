import "server-only";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { FormState } from "@/types/finance";
import { apiRequest, sessionCookieName } from "@/lib/api";

const unavailable = "Serviço temporariamente indisponível. Tente novamente.";

/** Envia uma alteração à API e atualiza todas as telas. Erros da API viram mensagem do formulário. */
export async function mutate(
  path: string | null,
  method: "POST" | "PATCH" | "DELETE",
  body?: Record<string, string | boolean | null>,
): Promise<FormState> {
  if (!(await cookies()).has(sessionCookieName)) redirect("/auth/login");
  if (!path) return { error: "Registro não encontrado." };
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
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Monta o caminho do recurso a partir do campo oculto "id", ou null se ele for inválido. */
export function resourcePath(base: string, formData: FormData) {
  const id = String(formData.get("id") ?? "");
  return /^[0-9a-f-]{36}$/i.test(id) ? `${base}/${id}` : null;
}

/** Lê "account:<id>" ou "card:<id>" e devolve a origem no formato da API. */
export function sourceFields(formData: FormData, name = "source") {
  const [kind, id = ""] = field(formData, name).split(":");
  return kind === "card" ? { accountId: null, cardId: id } : { accountId: id, cardId: null };
}

export function field(formData: FormData, name: string) {
  return String(formData.get(name) ?? "");
}

/**
 * Converte "1.234,56", "1.500" ou "1234.56" para o formato da API ("1234.56").
 * Sem vírgula, pontos a cada três dígitos são separadores de milhar.
 */
export function moneyField(formData: FormData, name: string) {
  const text = field(formData, name).replace(/\s|R\$/g, "");
  if (text.includes(",")) return text.replace(/\./g, "").replace(",", ".");
  return /^-?\d{1,3}(\.\d{3})+$/.test(text) ? text.replace(/\./g, "") : text;
}

/**
 * Número decimal com até 8 casas, como quantidade de cotas ou cotação: "10,5", "1.234,56789"
 * ou "1234.56789". Com vírgula, os pontos são separadores de milhar.
 */
export function decimalField(formData: FormData, name: string) {
  const text = field(formData, name).replace(/\s|R\$/g, "");
  return text.includes(",") ? text.replace(/\./g, "").replace(",", ".") : text;
}
