"use client";

import { deleteMyAccountAction } from "@/actions/profile";
import { FormError } from "@/components/ui/form-parts";
import { fieldClass, labelClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";

export function DeleteAccountForm({ hasPassword }: { hasPassword: boolean }) {
  const [state, onSubmit, pending] = useFormAction(deleteMyAccountAction);

  return (
    <form
      onSubmit={(event) => {
        if (window.confirm("Excluir a conta e todos os dados? Não é possível desfazer.")) onSubmit(event);
        else event.preventDefault();
      }}
      className="space-y-4"
    >
      {hasPassword ? (
        <div className="space-y-1">
          <label htmlFor="delete-password" className={labelClass}>Senha atual</label>
          <input
            id="delete-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className={fieldClass}
          />
        </div>
      ) : (
        <div className="space-y-1">
          <label htmlFor="delete-confirm" className={labelClass}>Digite EXCLUIR para confirmar</label>
          <input
            id="delete-confirm"
            name="confirm"
            autoComplete="off"
            required
            pattern="[Ee][Xx][Cc][Ll][Uu][Ii][Rr]"
            className={fieldClass}
          />
        </div>
      )}
      <label className="flex items-start gap-2 text-sm text-slate-700">
        <input type="checkbox" name="understood" required className="mt-0.5 h-4 w-4 accent-rose-600" />
        Entendo que contas, cartões, lançamentos, recorrências e orçamentos serão apagados para sempre.
      </label>
      <FormError state={state} />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center justify-center rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {pending ? "Excluindo…" : "Excluir minha conta"}
      </button>
    </form>
  );
}
