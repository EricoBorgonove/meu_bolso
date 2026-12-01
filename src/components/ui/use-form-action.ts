"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import type { FormState } from "@/types/finance";

type Action = (previous: FormState, formData: FormData) => Promise<FormState>;

/**
 * Envia o formulário pela ação sem usar o atributo action. Com action, o React 19 limpa os campos
 * ao fim de cada envio, e um erro da API apagaria o que a pessoa digitou.
 */
export function submitKeepingFields(dispatch: (formData: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  };
}

/** useActionState que chama onDone quando a ação termina sem erro. Use o handler em onSubmit. */
export function useFormAction(action: Action, onDone?: () => void) {
  const [state, dispatch, pending] = useActionState<FormState, FormData>(async (previous, formData) => {
    const result = await action(previous, formData);
    if (result && "ok" in result) onDone?.();
    return result;
  }, null);
  return [state, submitKeepingFields(dispatch), pending] as const;
}
