"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiRequest, sessionCookieName } from "@/lib/api";

export type TransactionFormState = { error: string } | { ok: true } | null;

const unavailable = { error: "Serviço temporariamente indisponível. Tente novamente." };

function normalizeAmount(value: string) {
  const text = value.replace(/\s|R\$/g, "");
  return text.includes(",") ? text.replace(/\./g, "").replace(",", ".") : text;
}

function transactionBody(formData: FormData) {
  return {
    type: String(formData.get("type") ?? ""),
    amount: normalizeAmount(String(formData.get("amount") ?? "")),
    date: String(formData.get("date") ?? ""),
    categoryId: String(formData.get("categoryId") ?? ""),
    description: String(formData.get("description") ?? ""),
  };
}

function transactionPath(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  return /^[0-9a-f-]{36}$/i.test(id) ? `/v1/transactions/${id}` : null;
}

async function send(
  path: string | null,
  method: "POST" | "PATCH" | "DELETE",
  body?: Record<string, string>,
): Promise<TransactionFormState> {
  if (!(await cookies()).has(sessionCookieName)) redirect("/auth/login");
  if (!path) return { error: "Lançamento não encontrado." };
  let response: Response;
  try {
    response = await apiRequest(path, body, method);
  } catch {
    return unavailable;
  }
  if (response.status === 401) redirect("/auth/login");
  if (!response.ok) {
    const { error } = await response.json().catch(() => ({})) as { error?: string };
    return { error: error ?? unavailable.error };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function createTransactionAction(_prev: TransactionFormState, formData: FormData) {
  return send("/v1/transactions", "POST", transactionBody(formData));
}

export async function updateTransactionAction(_prev: TransactionFormState, formData: FormData) {
  return send(transactionPath(formData), "PATCH", transactionBody(formData));
}

export async function deleteTransactionAction(_prev: TransactionFormState, formData: FormData) {
  return send(transactionPath(formData), "DELETE");
}
