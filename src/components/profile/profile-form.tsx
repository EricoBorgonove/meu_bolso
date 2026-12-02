"use client";

import { updateProfileAction } from "@/actions/profile";
import { FormError } from "@/components/ui/form-parts";
import { fieldClass, labelClass, primaryButtonClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import type { UserProfile } from "@/types/finance";

export function ProfileForm({ user }: { user: UserProfile }) {
  const [state, onSubmit, pending] = useFormAction(updateProfileAction);

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1">
        <label htmlFor="profile-name" className={labelClass}>Nome</label>
        <input
          id="profile-name"
          name="name"
          autoComplete="name"
          required
          maxLength={80}
          defaultValue={user.name ?? ""}
          placeholder="Como você quer ser chamado"
          className={fieldClass}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="profile-email" className={labelClass}>E-mail</label>
        <input id="profile-email" value={user.email} readOnly disabled className={`${fieldClass} bg-slate-50 text-slate-500`} />
        <p className="text-xs text-slate-500">O e-mail é usado para entrar e ainda não pode ser alterado.</p>
      </div>
      <FormError state={state} />
      {state && "ok" in state ? <p className="text-sm text-emerald-700" role="status">Dados salvos.</p> : null}
      <button type="submit" disabled={pending} className={primaryButtonClass}>
        {pending ? "Salvando…" : "Salvar"}
      </button>
    </form>
  );
}
