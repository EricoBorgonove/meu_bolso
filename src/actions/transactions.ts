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
    method: field(formData, "method"),
  };
}

/**
 * Cria um lançamento. Com "repeat" semanal, mensal ou anual, cria uma recorrência que começa na
 * data informada e lança cada ocorrência quando ela chega.
 */
export async function createTransactionAction(_prev: FormState, formData: FormData) {
  const repeat = field(formData, "repeat");
  if (["weekly", "monthly", "yearly"].includes(repeat)) {
    const { date, ...body } = transactionBody(formData);
    return mutate("/v1/recurrences", "POST", {
      ...body,
      frequency: repeat,
      startDate: date,
      endDate: field(formData, "endDate"),
      pixRecipient: field(formData, "pixRecipient"),
      pixKey: field(formData, "pixKey"),
    });
  }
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
