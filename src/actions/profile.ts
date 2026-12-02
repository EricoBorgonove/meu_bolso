"use server";

import type { FormState } from "@/types/finance";
import { field, mutate } from "@/lib/mutation";

export async function updateProfileAction(_prev: FormState, formData: FormData) {
  return mutate("/v1/auth/me", "PATCH", { name: field(formData, "name") });
}
