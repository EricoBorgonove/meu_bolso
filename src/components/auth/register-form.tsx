"use client";

import { useActionState } from "react";
import { submitKeepingFields } from "@/components/ui/use-form-action";
import Link from "next/link";
import { registerAction, type AuthFormState } from "@/actions/auth";
import { MIN_PASSWORD, NewPasswordField } from "@/components/auth/new-password-field";

export function RegisterForm() {
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(
    registerAction,
    null,
  );

  return (
    <form
      onSubmit={submitKeepingFields(formAction)}
      className="space-y-4 rounded-2xl border border-emerald-100/80 bg-white/95 p-6 shadow-sm backdrop-blur"
    >
      <div className="space-y-1">
        <label htmlFor="register-name" className="text-sm font-medium text-slate-700">
          Nome
        </label>
        <input
          id="register-name"
          name="name"
          autoComplete="name"
          required
          maxLength={80}
          className="w-full rounded-xl border border-emerald-100 bg-white px-3 py-2.5 text-sm outline-none ring-emerald-500/30 focus:ring-2"
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="register-email" className="text-sm font-medium text-slate-700">
          E-mail
        </label>
        <input
          id="register-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className="w-full rounded-xl border border-emerald-100 bg-white px-3 py-2.5 text-sm outline-none ring-emerald-500/30 focus:ring-2"
        />
      </div>
      <NewPasswordField id="register-password" className="w-full rounded-xl border border-emerald-100 bg-white px-3 py-2.5 text-sm outline-none ring-emerald-500/30 focus:ring-2" />
      <div className="space-y-1">
        <label htmlFor="register-confirm" className="text-sm font-medium text-slate-700">
          Confirmar senha
        </label>
        <input
          id="register-confirm"
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD}
          className="w-full rounded-xl border border-emerald-100 bg-white px-3 py-2.5 text-sm outline-none ring-emerald-500/30 focus:ring-2"
        />
      </div>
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
