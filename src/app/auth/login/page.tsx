import type { Metadata } from "next";
import Link from "next/link";
import { GoogleButton, GoogleNotice } from "@/components/auth/google-button";
import { LoginForm } from "@/components/auth/login-form";
import { googleEnabled } from "@/lib/google";

export const metadata: Metadata = {
  title: "Entrar",
};

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<{ conta?: string; google?: string }>;
}) {
  const [{ conta, google }, withGoogle] = await Promise.all([searchParams, googleEnabled()]);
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
        {conta === "excluida" ? (
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900" role="status">
            Sua conta e todos os dados foram excluídos.
          </p>
        ) : null}
        <GoogleNotice code={google} />
        {withGoogle ? <GoogleButton /> : null}
        <LoginForm />
      </div>
    </div>
  );
}
