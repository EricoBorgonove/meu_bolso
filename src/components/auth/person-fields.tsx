"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { StateSelect } from "@/components/profile/state-select";
import { MaskedInput } from "@/components/ui/masked-input";
import { fieldClass, labelClass } from "@/components/ui/styles";
import { formatCpf, formatPhone } from "@/lib/brazil";

export const legendClass = "text-xs font-semibold uppercase tracking-wide text-emerald-800";

export function Field({ id, label, children, hint }: { id: string; label: string; children: ReactNode; hint?: string }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className={labelClass}>{label}</label>
      {children}
      {hint ? <p className="text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

/** Dados pessoais do cadastro, usados no cadastro com senha e ao completar o cadastro pelo Google. */
export function PersonFields({ defaultName }: { defaultName?: string }) {
  return (
    <fieldset className="space-y-4">
      <legend className={legendClass}>Seus dados</legend>
      <Field id="register-name" label="Nome completo">
        <input
          id="register-name"
          name="name"
          autoComplete="name"
          required
          maxLength={80}
          defaultValue={defaultName}
          className={fieldClass}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="register-cpf" label="CPF" hint="Uma conta por CPF.">
          <MaskedInput
            id="register-cpf"
            name="cpf"
            format={formatCpf}
            required
            placeholder="000.000.000-00"
            pattern="\d{3}\.\d{3}\.\d{3}-\d{2}"
            title="Informe os 11 dígitos do CPF"
            className={fieldClass}
          />
        </Field>
        <Field id="register-birth" label="Data de nascimento" hint="É preciso ter 18 anos ou mais.">
          <input id="register-birth" name="birthDate" type="date" autoComplete="bday" required className={fieldClass} />
        </Field>
      </div>
      <Field id="register-phone" label="Celular">
        <MaskedInput
          id="register-phone"
          name="phone"
          format={formatPhone}
          autoComplete="tel-national"
          required
          placeholder="(92) 99123-4567"
          pattern="\(\d{2}\) 9\d{4}-\d{4}"
          title="Informe o DDD e o número do celular"
          className={fieldClass}
        />
      </Field>
      <div className="grid grid-cols-[1fr_6rem] gap-3">
        <Field id="register-city" label="Cidade onde mora">
          <input
            id="register-city"
            name="city"
            autoComplete="address-level2"
            required
            maxLength={80}
            className={fieldClass}
          />
        </Field>
        <Field id="register-state" label="UF">
          <StateSelect id="register-state" className={fieldClass} />
        </Field>
      </div>
    </fieldset>
  );
}

export function TermsCheckbox() {
  return (
    <label className="flex items-start gap-2 text-sm text-slate-700">
      <input type="checkbox" name="acceptTerms" required className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-600" />
      <span>
        Li e aceito a{" "}
        <Link href="/privacidade" target="_blank" className="font-medium text-emerald-700 underline">
          política de privacidade
        </Link>
        .
      </span>
    </label>
  );
}
