import type { Metadata } from "next";
import Link from "next/link";
import { GoogleButton, GoogleNotice } from "@/components/auth/google-button";
import { RegisterForm } from "@/components/auth/register-form";
import { googleEnabled } from "@/lib/google";

export const metadata: Metadata = {
  title: "Criar conta",
};

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  const [{ google }, withGoogle] = await Promise.all([searchParams, googleEnabled()]);
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-emerald-50 via-white to-slate-50 px-4 py-12">
      <div className="mb-8 text-center">
        <Link href="/" className="inline-flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-lg font-bold text-white shadow-sm">
            MB
          </span>
          <span className="text-lg font-semibold text-emerald-950">Meu Bolso</span>
        </Link>
        <p className="mt-2 text-sm text-slate-600">
          Conta própria do app — dados isolados por usuário no banco.
        </p>
      </div>
      <div className="w-full max-w-md space-y-3">
        <GoogleNotice code={google} />
        {withGoogle ? <GoogleButton /> : null}
        <RegisterForm />
      </div>
    </div>
  );
}
