"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

const MIN_PASSWORD = 8;

export function RegisterForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setSuccess(null);

    if (password.length < MIN_PASSWORD) {
      setMessage(`A senha deve ter pelo menos ${MIN_PASSWORD} caracteres.`);
      return;
    }
    if (password !== confirm) {
      setMessage("As senhas não coincidem.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const origin = window.location.origin;
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${origin}/auth/callback?next=/dashboard`,
        },
      });

      if (error) {
        setMessage(error.message);
        setLoading(false);
        return;
      }

      if (data.session) {
        window.location.href = "/dashboard";
        return;
      }

      setSuccess(
        "Conta criada. Se o projeto exige confirmação de e-mail, abra o link que enviamos antes de entrar.",
      );
      setLoading(false);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Erro ao cadastrar.");
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-4 rounded-2xl border border-emerald-100/80 bg-white/95 p-6 shadow-sm backdrop-blur"
    >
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
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-xl border border-emerald-100 bg-white px-3 py-2.5 text-sm outline-none ring-emerald-500/30 focus:ring-2"
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="register-password" className="text-sm font-medium text-slate-700">
          Senha (mín. {MIN_PASSWORD} caracteres)
        </label>
        <input
          id="register-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-xl border border-emerald-100 bg-white px-3 py-2.5 text-sm outline-none ring-emerald-500/30 focus:ring-2"
        />
      </div>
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
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className="w-full rounded-xl border border-emerald-100 bg-white px-3 py-2.5 text-sm outline-none ring-emerald-500/30 focus:ring-2"
        />
      </div>
      {message ? (
        <p className="text-sm text-red-600" role="alert">
          {message}
        </p>
      ) : null}
      {success ? (
        <p className="text-sm text-emerald-800" role="status">
          {success}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={loading}
        className="flex w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {loading ? "Criando conta…" : "Criar conta"}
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
