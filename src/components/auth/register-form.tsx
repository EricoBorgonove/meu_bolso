"use client";

import { useActionState, type ReactNode } from "react";
import Link from "next/link";
import { registerAction, type AuthFormState } from "@/actions/auth";
import { MIN_PASSWORD, NewPasswordField } from "@/components/auth/new-password-field";
import { StateSelect } from "@/components/profile/state-select";
import { MaskedInput } from "@/components/ui/masked-input";
import { fieldClass, labelClass } from "@/components/ui/styles";
import { submitKeepingFields } from "@/components/ui/use-form-action";
import { formatCpf, formatPhone } from "@/lib/brazil";

function Field({ id, label, children, hint }: { id: string; label: string; children: ReactNode; hint?: string }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className={labelClass}>{label}</label>
      {children}
      {hint ? <p className="text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

const legendClass = "text-xs font-semibold uppercase tracking-wide text-emerald-800";

export function RegisterForm() {
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(registerAction, null);

  return (
    <form
      onSubmit={submitKeepingFields(formAction)}
      className="space-y-6 rounded-2xl border border-emerald-100/80 bg-white/95 p-6 shadow-sm backdrop-blur"
    >
      <fieldset className="space-y-4">
        <legend className={legendClass}>Seus dados</legend>
        <Field id="register-name" label="Nome completo">
          <input id="register-name" name="name" autoComplete="name" required maxLength={80} className={fieldClass} />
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

      <fieldset className="space-y-4">
        <legend className={legendClass}>Acesso</legend>
        <Field id="register-email" label="E-mail">
          <input id="register-email" name="email" type="email" autoComplete="email" required className={fieldClass} />
        </Field>
        <NewPasswordField id="register-password" className={fieldClass} />
        <Field id="register-confirm" label="Confirmar senha">
          <input
            id="register-confirm"
            name="confirm"
            type="password"
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD}
            className={fieldClass}
          />
        </Field>
      </fieldset>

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

      {state?.error ? (
        <p className="text-sm text-red-600" role="alert">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="flex w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {pending ? "Criando conta…" : "Criar conta"}
      </button>
      <p className="text-center text-xs text-slate-600">
        Já tem conta?{" "}
        <Link href="/auth/login" className="font-medium text-emerald-700 hover:underline">
          Entrar
        </Link>
      </p>
    </form>
  );
}
