"use client";

import { useActionState } from "react";
import Link from "next/link";
import { registerAction, type AuthFormState } from "@/actions/auth";
import { MIN_PASSWORD, NewPasswordField } from "@/components/auth/new-password-field";
import { Field, PersonFields, TermsCheckbox, legendClass } from "@/components/auth/person-fields";
import { fieldClass } from "@/components/ui/styles";
import { submitKeepingFields } from "@/components/ui/use-form-action";

export function RegisterForm() {
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(registerAction, null);

  return (
    <form
      onSubmit={submitKeepingFields(formAction)}
      className="space-y-6 rounded-2xl border border-emerald-100/80 bg-white/95 p-6 shadow-sm backdrop-blur"
    >
      <PersonFields />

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

      <TermsCheckbox />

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
