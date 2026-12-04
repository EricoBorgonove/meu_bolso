import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { CircleAlert, CircleCheck } from "lucide-react";
import { AuthPage } from "@/components/auth/auth-page";
import { ResendVerification } from "@/components/auth/resend-verification";
import { primaryButtonClass } from "@/components/ui/styles";
import { ApiUnavailable, apiRequest, sessionCookieName } from "@/lib/api";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Confirmar e-mail" };

type Result = { ok: true; already: boolean } | { ok: false; error: string };

/** Confere o link com a API. Ela aceita o mesmo link de novo quando o e-mail já foi confirmado. */
async function verify(token: string): Promise<Result> {
  if (!token) return { ok: false, error: "Este link é inválido ou já foi usado." };
  try {
    const response = await apiRequest("/v1/auth/email/verify", { token });
    const body = await response.json().catch(() => ({})) as { status?: string; error?: string };
    if (response.ok) return { ok: true, already: body.status === "already" };
    return { ok: false, error: body.error ?? "Não foi possível confirmar o e-mail." };
  } catch (error) {
    if (error instanceof ApiUnavailable) return { ok: false, error: error.message };
    throw error;
  }
}

export default async function VerificarEmailPage({ searchParams }: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  const [result, cookieStore] = await Promise.all([verify(typeof token === "string" ? token : ""), cookies()]);
  const loggedIn = cookieStore.has(sessionCookieName);
  const next = loggedIn ? { href: "/dashboard", label: "Ir para o painel" } : { href: "/auth/login", label: "Entrar" };

  return (
    <AuthPage subtitle="Confirmação de e-mail">
      <div className="space-y-4 rounded-2xl border border-brand-100/80 bg-white/95 p-6 text-center shadow-sm">
        {result.ok ? (
          <>
            <CircleCheck className="mx-auto h-10 w-10 text-brand-600" aria-hidden />
            <h1 className="text-lg font-semibold text-navy-950">
              {result.already ? "Seu e-mail já estava confirmado" : "E-mail confirmado!"}
            </h1>
            <p className="text-sm text-slate-600">Tudo certo com a sua conta do Meu Bolso.</p>
          </>
        ) : (
          <>
            <CircleAlert className="mx-auto h-10 w-10 text-amber-500" aria-hidden />
            <h1 className="text-lg font-semibold text-navy-950">Não foi possível confirmar</h1>
            <p className="text-sm text-slate-600" role="alert">{result.error}</p>
            {loggedIn ? (
              <ResendVerification className="justify-center" />
            ) : (
              <p className="text-sm text-slate-600">Entre na sua conta para pedir um novo link de verificação.</p>
            )}
          </>
        )}
        <Link href={next.href} className={cn(primaryButtonClass, "w-full")}>{next.label}</Link>
      </div>
    </AuthPage>
  );
}
