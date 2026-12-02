import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";
import { GoogleButton, GoogleNotice } from "@/components/auth/google-button";
import { RegisterForm } from "@/components/auth/register-form";
import { googleEnabled } from "@/lib/google";

export const metadata: Metadata = {
  title: "Criar conta",
};

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  const [{ google }, withGoogle] = await Promise.all([searchParams, googleEnabled()]);
  return (
    <AuthPage subtitle="Crie sua conta para organizar suas finanças.">
      <GoogleNotice code={google} />
      {withGoogle ? <GoogleButton /> : null}
      <RegisterForm />
    </AuthPage>
  );
}
