"use client";

import { Trash2 } from "lucide-react";
import type { FormState } from "@/types/finance";
import { useFormAction } from "@/components/ui/use-form-action";

interface DeleteButtonProps {
  id: string;
  label: string;
  confirmMessage: string;
  /** Campos ocultos adicionais, como o id do registro pai. */
  extraFields?: Record<string, string>;
  action: (previous: FormState, formData: FormData) => Promise<FormState>;
}

export function DeleteButton({ id, label, confirmMessage, extraFields = {}, action }: DeleteButtonProps) {
  const [state, formAction, pending] = useFormAction(action);

  return (
    <form
      onSubmit={(event) => {
        if (window.confirm(confirmMessage)) formAction(event);
        else event.preventDefault();
      }}
      className="inline-flex items-center"
    >
      <input type="hidden" name="id" value={id} />
      {Object.entries(extraFields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <button
        type="submit"
        disabled={pending}
        aria-label={`Excluir ${label}`}
        className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
      >
        <Trash2 className="h-4 w-4" aria-hidden />
      </button>
      {state && "error" in state ? (
        <span className="max-w-40 text-xs text-rose-700" role="alert">
          {state.error}
        </span>
      ) : null}
    </form>
  );
}
