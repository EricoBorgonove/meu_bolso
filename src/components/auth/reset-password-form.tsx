"use client";

import { resetPasswordAction } from "@/actions/email";
import { MIN_PASSWORD, NewPasswordField } from "@/components/auth/new-password-field";
import { FormError } from "@/components/ui/form-parts";
import { fieldClass, labelClass, primaryButtonClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import { cn } from "@/lib/utils";

/** Nova senha pelo link do e-mail. O e-mail oculto ajuda o gerenciador de senhas a salvar a nova. */
export function ResetPasswordForm({ token, email }: { token: string; email: string }) {
  const [state, onSubmit, pending] = useFormAction(resetPasswordAction);

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-brand-100/80 bg-white/95 p-6 shadow-sm backdrop-blur">
      <input type="hidden" name="token" value={token} />
      <input type="email" name="username" value={email} autoComplete="username" readOnly hidden />
      <p className="text-sm text-slate-600">
        Conta: <span className="break-all font-medium text-slate-800">{email}</span>
      </p>
      <NewPasswordField id="reset-password" label="Nova senha" className={fieldClass} />
      <div className="space-y-1">
        <label htmlFor="reset-confirm" className={labelClass}>Confirmar nova senha</label>
        <input
          id="reset-confirm"
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD}
          className={fieldClass}
        />
      </div>
      <FormError state={state} />
      <button type="submit" disabled={pending} className={cn(primaryButtonClass, "w-full")}>
        {pending ? "Salvando…" : "Salvar nova senha"}
      </button>
      <p className="text-xs text-slate-500">Depois de salvar, todos os aparelhos conectados saem da conta.</p>
    </form>
  );
}
