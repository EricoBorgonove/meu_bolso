"use server";

import type { FormState } from "@/types/finance";
import { field, moneyField, mutate, resourcePath, sourceFields } from "@/lib/mutation";

function transactionBody(formData: FormData) {
  return {
    type: field(formData, "type"),
    amount: moneyField(formData, "amount"),
    date: field(formData, "date"),
    ...sourceFields(formData),
    categoryId: field(formData, "categoryId"),
    description: field(formData, "description"),
  };
}

export async function createTransactionAction(_prev: FormState, formData: FormData) {
  return mutate("/v1/transactions", "POST", {
    ...transactionBody(formData),
    installments: field(formData, "installments") || "1",
  });
}

export async function updateTransactionAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/transactions", formData), "PATCH", transactionBody(formData));
}

/** Com o campo "scope" igual a "installments", exclui todas as parcelas da compra. */
export async function deleteTransactionAction(_prev: FormState, formData: FormData) {
  const path = resourcePath("/v1/transactions", formData);
  const all = field(formData, "scope") === "installments";
  return mutate(path && (all ? `${path}?scope=installments` : path), "DELETE");
}
