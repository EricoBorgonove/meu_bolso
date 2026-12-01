"use server";

import type { FormState } from "@/types/finance";
import { field, moneyField, mutate, resourcePath } from "@/lib/mutation";

function transactionBody(formData: FormData) {
  return {
    type: field(formData, "type"),
    amount: moneyField(formData, "amount"),
    date: field(formData, "date"),
    accountId: field(formData, "accountId"),
    categoryId: field(formData, "categoryId"),
    description: field(formData, "description"),
  };
}

export async function createTransactionAction(_prev: FormState, formData: FormData) {
  return mutate("/v1/transactions", "POST", transactionBody(formData));
}

export async function updateTransactionAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/transactions", formData), "PATCH", transactionBody(formData));
}

export async function deleteTransactionAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/transactions", formData), "DELETE");
}
