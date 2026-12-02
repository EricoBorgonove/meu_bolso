"use client";

import { useActionState } from "react";
import { completeGoogleAction, linkGoogleAction, type AuthFormState } from "@/actions/auth";
import { PersonFields, TermsCheckbox } from "@/components/auth/person-fields";
import { fieldClass, labelClass, primaryButtonClass } from "@/components/ui/styles";
import { submitKeepingFields } from "@/components/ui/use-form-action";
import { cn } from "@/lib/utils";

const cardClass = "space-y-6 rounded-2xl border border-emerald-100/80 bg-white/95 p-6 shadow-sm backdrop-blur";

function FormMessage({ state }: { state: AuthFormState }) {
  return state?.error ? <p className="text-sm text-red-600" role="alert">{state.error}</p> : null;
}

/** Dados que o Google não fornece, pedidos na primeira entrada pelo Google. */
export function CompleteGoogleForm({ email, name }: { email: string; name: string }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(completeGoogleAction, null);
  return (
    <form onSubmit={submitKeepingFields(action)} className={cardClass}>
      <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
        Conta Google: <strong className="break-all">{email}</strong>
      </p>
      <PersonFields defaultName={name} />
      <TermsCheckbox />
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className={cn(primaryButtonClass, "w-full")}>
        {pending ? "Criando conta…" : "Criar conta"}
      </button>
    </form>
  );
}

/** Liga o Google a uma conta que já existe com o mesmo e-mail, confirmando a senha dela. */
export function LinkGoogleForm() {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(linkGoogleAction, null);
  return (
    <form onSubmit={submitKeepingFields(action)} className={cardClass}>
      <div className="space-y-1">
        <label htmlFor="link-password" className={labelClass}>Senha da conta Meu Bolso</label>
        <input
          id="link-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={fieldClass}
        />
      </div>
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className={cn(primaryButtonClass, "w-full")}>
        {pending ? "Ligando…" : "Ligar ao Google e entrar"}
      </button>
    </form>
  );
}
