import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";
import { GoogleButton, GoogleNotice } from "@/components/auth/google-button";
import { LoginForm } from "@/components/auth/login-form";
import { googleEnabled } from "@/lib/google";

export const metadata: Metadata = {
  title: "Entrar",
};

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<{ conta?: string; google?: string; senha?: string; admin?: string }>;
}) {
  const [{ conta, google, senha, admin }, withGoogle] = await Promise.all([searchParams, googleEnabled()]);
  return (
    <AuthPage subtitle="Entre com e-mail e senha da sua conta">
      {conta === "excluida" ? (
        <p className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900" role="status">
          Sua conta e todos os dados foram excluídos.
        </p>
      ) : null}
      {admin === "expirou" ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">
          A etapa do código expirou. Entre de novo com e-mail e senha.
        </p>
      ) : null}
      {senha === "redefinida" ? (
        <p className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900" role="status">
          Senha redefinida. Entre com a nova senha; os outros aparelhos saíram da conta.
        </p>
      ) : null}
      <GoogleNotice code={google} />
      {withGoogle ? <GoogleButton /> : null}
      <LoginForm />
    </AuthPage>
  );
}
