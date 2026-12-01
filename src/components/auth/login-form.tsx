"use client";

import { useActionState } from "react";
import { submitKeepingFields } from "@/components/ui/use-form-action";
import Link from "next/link";
import { loginAction, type AuthFormState } from "@/actions/auth";

export function LoginForm() {
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(
    loginAction,
    null,
  );

  return (
    <form
      onSubmit={submitKeepingFields(formAction)}
      className="space-y-4 rounded-2xl border border-emerald-100/80 bg-white/95 p-6 shadow-sm backdrop-blur"
    >
      <div className="space-y-1">
        <label htmlFor="email" className="text-sm font-medium text-slate-700">
          E-mail
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className="w-full rounded-xl border border-emerald-100 bg-white px-3 py-2.5 text-sm outline-none ring-emerald-500/30 focus:ring-2"
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="password" className="text-sm font-medium text-slate-700">
          Senha
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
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
        {pending ? "Entrando…" : "Entrar"}
      </button>
      <p className="text-center text-xs text-slate-600">
        Novo por aqui?{" "}
        <Link href="/auth/register" className="font-medium text-emerald-700 hover:underline">
          Criar conta grátis
        </Link>
      </p>
    </form>
  );
}
