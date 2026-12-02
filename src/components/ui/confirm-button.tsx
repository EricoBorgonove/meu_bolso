"use client";

import type { ReactNode } from "react";
import type { FormState } from "@/types/finance";
import { useFormAction } from "@/components/ui/use-form-action";
import { cn } from "@/lib/utils";

/** Botão com texto que pede confirmação antes de enviar a ação. */
export function ConfirmButton({ id, children, confirmMessage, action, className }: {
  id?: string;
  children: ReactNode;
  confirmMessage: string;
  action: (previous: FormState, formData: FormData) => Promise<FormState>;
  className?: string;
}) {
  const [state, onSubmit, pending] = useFormAction(action);

  return (
    <form
      onSubmit={(event) => {
        if (window.confirm(confirmMessage)) onSubmit(event);
        else event.preventDefault();
      }}
      className="inline-flex flex-col items-end gap-1"
    >
      {id ? <input type="hidden" name="id" value={id} /> : null}
      <button
        type="submit"
        disabled={pending}
        className={cn(
          "rounded-lg px-3 py-1.5 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50",
          className,
        )}
      >
        {children}
      </button>
      {state && "error" in state ? (
        <span className="max-w-48 text-xs text-rose-700" role="alert">{state.error}</span>
      ) : null}
    </form>
  );
}
