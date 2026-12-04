import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminCodeForm } from "@/components/admin/admin-code-form";
import { AuthPage } from "@/components/auth/auth-page";
import { readAdminTicket } from "@/lib/admin";

export const metadata: Metadata = { title: "Código de acesso" };

/** Segunda etapa do login do administrador. Sem a ficha da primeira etapa, volta para o login. */
export default async function AdminEntrarPage() {
  if (!(await readAdminTicket())) redirect("/auth/login?admin=expirou");
  return (
    <AuthPage subtitle="Administração: confirme com o código do seu aplicativo autenticador">
      <AdminCodeForm />
    </AuthPage>
  );
}
