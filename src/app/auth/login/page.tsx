import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Entrar",
};

interface LoginPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/dashboard");
  }

  const { error: errorParam } = await searchParams;
  const callbackError =
    errorParam === "auth"
      ? "Link inválido ou expirado. Peça um novo e-mail de confirmação."
      : errorParam
        ? decodeURIComponent(errorParam)
        : null;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-emerald-50 via-white to-slate-50 px-4 py-12">
      <div className="mb-8 text-center">
        <Link href="/" className="inline-flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-lg font-bold text-white shadow-sm">
            MB
          </span>
          <span className="text-lg font-semibold text-emerald-950">Meu Bolso</span>
        </Link>
        <p className="mt-2 text-sm text-slate-600">Entre com e-mail e senha da sua conta</p>
      </div>
      <div className="w-full max-w-md space-y-3">
        {callbackError ? (
          <p
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center text-sm text-red-800"
            role="alert"
          >
            {callbackError}
          </p>
        ) : null}
        <LoginForm />
      </div>
    </div>
  );
}
