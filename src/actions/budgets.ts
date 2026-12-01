"use server";

import type { FormState } from "@/types/finance";
import { field, moneyField, mutate, resourcePath } from "@/lib/mutation";

export async function createBudgetAction(_prev: FormState, formData: FormData) {
  return mutate("/v1/budgets", "POST", {
    categoryId: field(formData, "categoryId"),
    month: field(formData, "month"),
    limit: moneyField(formData, "limit"),
  });
}

export async function updateBudgetAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/budgets", formData), "PATCH", { limit: moneyField(formData, "limit") });
}

export async function deleteBudgetAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/budgets", formData), "DELETE");
}

export async function copyBudgetsAction(_prev: FormState, formData: FormData) {
  return mutate("/v1/budgets/copy", "POST", { month: field(formData, "month") });
}
