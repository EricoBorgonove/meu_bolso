import type { Metadata } from "next";
import Link from "next/link";
import { CircleAlert } from "lucide-react";
import { AuthPage } from "@/components/auth/auth-page";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { primaryButtonClass } from "@/components/ui/styles";
import { ApiUnavailable, apiRequest } from "@/lib/api";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Redefinir senha" };

/** Confere o link antes de mostrar o formulário, sem gastá-lo. */
async function check(token: string): Promise<{ email: string } | { error: string }> {
  if (!/^[\w-]{43}$/.test(token)) return { error: "Este link é inválido ou já foi usado." };
  try {
    const response = await apiRequest("/v1/auth/password/reset/check", { token });
    const body = await response.json().catch(() => ({})) as { email?: string; error?: string };
    if (response.ok && body.email) return { email: body.email };
    return { error: body.error ?? "Não foi possível conferir o link." };
  } catch (error) {
    if (error instanceof ApiUnavailable) return { error: error.message };
    throw error;
  }
}

export default async function RedefinirSenhaPage({ searchParams }: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  const value = typeof token === "string" ? token : "";
  const result = await check(value);

  return (
    <AuthPage subtitle="Crie uma nova senha para a sua conta">
      {"email" in result ? (
        <ResetPasswordForm token={value} email={result.email} />
      ) : (
        <div className="space-y-4 rounded-2xl border border-brand-100/80 bg-white/95 p-6 text-center shadow-sm">
          <CircleAlert className="mx-auto h-10 w-10 text-amber-500" aria-hidden />
          <h1 className="text-lg font-semibold text-navy-950">Link indisponível</h1>
          <p className="text-sm text-slate-600" role="alert">{result.error}</p>
          <Link href="/esqueci-senha" className={cn(primaryButtonClass, "w-full")}>Pedir um novo link</Link>
        </div>
      )}
    </AuthPage>
  );
}
