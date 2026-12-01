"use client";

import { useActionState } from "react";
import { Trash2 } from "lucide-react";
import { deleteTransactionAction, type TransactionFormState } from "@/app/transacoes/actions";

export function DeleteTransactionButton({ id, label }: { id: string; label: string }) {
  const [state, formAction, pending] = useActionState<TransactionFormState, FormData>(
    deleteTransactionAction,
    null,
  );

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(`Excluir o lançamento "${label}"? Esta ação não pode ser desfeita.`)) {
          event.preventDefault();
        }
      }}
      className="inline-flex items-center"
    >
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={pending}
        aria-label={`Excluir ${label}`}
        className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
      >
        <Trash2 className="h-4 w-4" aria-hidden />
      </button>
      {state && "error" in state ? (
        <span className="text-xs text-rose-700" role="alert">
          {state.error}
        </span>
      ) : null}
    </form>
  );
}
