"use client";

import { useActionState } from "react";
import type { FormState } from "@/types/finance";

type Action = (previous: FormState, formData: FormData) => Promise<FormState>;

/** useActionState que chama onDone quando a ação termina sem erro. */
export function useFormAction(action: Action, onDone?: () => void) {
  return useActionState<FormState, FormData>(async (previous, formData) => {
    const result = await action(previous, formData);
    if (result && "ok" in result) onDone?.();
    return result;
  }, null);
}
