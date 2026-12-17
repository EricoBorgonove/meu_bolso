"use server";

import type { FormState } from "@/types/finance";
import { field, moneyField, mutate, resourcePath } from "@/lib/mutation";

function accountBody(formData: FormData) {
  return {
    name: field(formData, "name"),
    type: field(formData, "type"),
    initialBalance: moneyField(formData, "initialBalance") || "0",
    includeInTotal: formData.get("includeInTotal") === "on",
  };
}

export async function createAccountAction(_prev: FormState, formData: FormData) {
  return mutate("/v1/accounts", "POST", accountBody(formData));
}

export async function updateAccountAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/accounts", formData), "PATCH", accountBody(formData));
}

export async function deleteAccountAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/accounts", formData), "DELETE");
}
