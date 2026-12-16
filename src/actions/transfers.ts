"use server";

import type { FormState } from "@/types/finance";
import { field, moneyField, mutate, resourcePath } from "@/lib/mutation";

function transferBody(formData: FormData) {
  return {
    fromAccountId: field(formData, "fromAccountId"),
    toAccountId: field(formData, "toAccountId"),
    amount: moneyField(formData, "amount"),
    date: field(formData, "date"),
    description: field(formData, "description"),
  };
}

export async function createTransferAction(_prev: FormState, formData: FormData) {
  return mutate("/v1/transfers", "POST", transferBody(formData));
}

export async function updateTransferAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/transfers", formData), "PATCH", transferBody(formData));
}

export async function deleteTransferAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/transfers", formData), "DELETE");
}
