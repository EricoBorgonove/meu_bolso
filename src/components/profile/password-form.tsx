"use client";

import { useState } from "react";
import { changePasswordAction } from "@/actions/profile";
import { MIN_PASSWORD, NewPasswordField } from "@/components/auth/new-password-field";
import { FormError } from "@/components/ui/form-parts";
import { fieldClass, labelClass, primaryButtonClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";

/** Troca de senha. Depois de trocar, os campos são limpos e os outros aparelhos saem da conta. */
export function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const [version, setVersion] = useState(0);
  const [state, onSubmit, pending] = useFormAction(changePasswordAction, () => setVersion((value) => value + 1));

  return (
    <form key={version} onSubmit={onSubmit} className="space-y-4">
      {hasPassword ? (
        <div className="space-y-1">
          <label htmlFor="current-password" className={labelClass}>Senha atual</label>
          <input
            id="current-password"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            required
            className={fieldClass}
          />
        </div>
      ) : null}
      <NewPasswordField id="new-password" name="newPassword" label="Nova senha" className={fieldClass} />
      <div className="space-y-1">
        <label htmlFor="confirm-password" className={labelClass}>Confirmar nova senha</label>
        <input
          id="confirm-password"
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD}
          className={fieldClass}
        />
      </div>
      <FormError state={state} />
      {state && "ok" in state ? (
        <p className="text-sm text-emerald-700" role="status">
          {hasPassword ? "Senha alterada." : "Senha definida."} Os outros aparelhos foram desconectados.
        </p>
      ) : null}
      <button type="submit" disabled={pending} className={primaryButtonClass}>
        {pending ? "Salvando…" : hasPassword ? "Alterar senha" : "Definir senha"}
      </button>
    </form>
  );
}
