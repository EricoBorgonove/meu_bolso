"use server";

import type { FormState } from "@/types/finance";
import { field, mutate, resourcePath } from "@/lib/mutation";

export async function updateProfileAction(_prev: FormState, formData: FormData) {
  return mutate("/v1/auth/me", "PATCH", { name: field(formData, "name") });
}

export async function revokeSessionAction(_prev: FormState, formData: FormData) {
  return mutate(resourcePath("/v1/auth/sessions", formData), "DELETE");
}

export async function revokeOtherSessionsAction() {
  return mutate("/v1/auth/sessions?scope=others", "DELETE");
}
