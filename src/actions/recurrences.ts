"use server";

import type { FormState } from "@/types/finance";
import { field, moneyField, mutate, resourcePath, sourceFields } from "@/lib/mutation";

/** Altera as próximas ocorrências; as já lançadas continuam como estão. */
export async function updateRecurrenceAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/recurrences", formData), "PATCH", {
    amount: moneyField(formData, "amount"),
    ...sourceFields(formData),
    categoryId: field(formData, "categoryId"),
    description: field(formData, "description"),
    endDate: field(formData, "endDate"),
    // Favorecido e chave só existem no formulário de um Pix recorrente.
    ...(formData.has("pixRecipient")
      ? { pixRecipient: field(formData, "pixRecipient"), pixKey: field(formData, "pixKey") }
      : {}),
  });
}

export async function deleteRecurrenceAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/recurrences", formData), "DELETE");
}
