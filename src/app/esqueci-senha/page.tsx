import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = { title: "Esqueci minha senha" };

export default function EsqueciSenhaPage() {
  return (
    <AuthPage subtitle="Informe o e-mail da conta e enviaremos um link para criar uma nova senha">
      <ForgotPasswordForm />
    </AuthPage>
  );
}
