"use server";

import type { FormState } from "@/types/finance";
import { field, mutate, resourcePath } from "@/lib/mutation";

function categoryBody(formData: FormData) {
  return {
    name: field(formData, "name"),
    type: field(formData, "type"),
    color: field(formData, "color"),
  };
}

export async function createCategoryAction(_prev: FormState, formData: FormData) {
  return mutate("/v1/categories", "POST", categoryBody(formData));
}

export async function updateCategoryAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/categories", formData), "PATCH", categoryBody(formData));
}

export async function deleteCategoryAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/categories", formData), "DELETE");
}
