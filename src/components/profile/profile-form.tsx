"use client";

import type { ReactNode } from "react";
import { updateProfileAction } from "@/actions/profile";
import { StateSelect } from "@/components/profile/state-select";
import { FormError } from "@/components/ui/form-parts";
import { MaskedInput } from "@/components/ui/masked-input";
import { fieldClass, labelClass, primaryButtonClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import { formatBirthDate, formatPhone, maskCpf } from "@/lib/brazil";
import type { UserProfile } from "@/types/finance";

function Fixed({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="truncate text-sm font-medium text-slate-800">{value}</dd>
    </div>
  );
}

export function ProfileForm({ user }: { user: UserProfile }) {
  const [state, onSubmit, pending] = useFormAction(updateProfileAction);

  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-slate-50 px-4 py-3 sm:grid-cols-3">
        <Fixed label="CPF" value={maskCpf(user.cpf)} />
        <Fixed label="Nascimento" value={formatBirthDate(user.birthDate)} />
        <div className="col-span-2 sm:col-span-1">
          <Fixed label="E-mail" value={<span title={user.email}>{user.email}</span>} />
        </div>
      </dl>
      <p className="-mt-2 text-xs text-slate-500">CPF, nascimento e e-mail identificam a conta e não podem ser alterados.</p>

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1">
          <label htmlFor="profile-name" className={labelClass}>Nome completo</label>
          <input
            id="profile-name"
            name="name"
            autoComplete="name"
            required
            maxLength={80}
            defaultValue={user.name}
            className={fieldClass}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="profile-phone" className={labelClass}>Celular</label>
          <MaskedInput
            id="profile-phone"
            name="phone"
            format={formatPhone}
            defaultValue={user.phone}
            autoComplete="tel-national"
            required
            pattern="\(\d{2}\) 9\d{4}-\d{4}"
            title="Informe o DDD e o número do celular"
            className={fieldClass}
          />
        </div>
        <div className="grid grid-cols-[1fr_6rem] gap-3">
          <div className="space-y-1">
            <label htmlFor="profile-city" className={labelClass}>Cidade onde mora</label>
            <input
              id="profile-city"
              name="city"
              autoComplete="address-level2"
              required
              maxLength={80}
              defaultValue={user.city}
              className={fieldClass}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="profile-state" className={labelClass}>UF</label>
            <StateSelect id="profile-state" defaultValue={user.state} className={fieldClass} />
          </div>
        </div>
        <FormError state={state} />
        {state && "ok" in state ? <p className="text-sm text-emerald-700" role="status">Dados salvos.</p> : null}
        <button type="submit" disabled={pending} className={primaryButtonClass}>
          {pending ? "Salvando…" : "Salvar"}
        </button>
      </form>
    </div>
  );
}
