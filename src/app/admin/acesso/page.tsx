import type { Metadata } from "next";
import { AdminSiteEntry } from "@/components/admin/admin-site-entry";
import { AuthPage } from "@/components/auth/auth-page";

export const metadata: Metadata = { title: "Entrando" };

/** Entrada pelo painel do site, que já pediu a senha e o código: /admin/acesso#bilhete. */
export default function AdminAcessoPage() {
  return (
    <AuthPage subtitle="Administração: entrada pelo painel do site">
      <AdminSiteEntry />
    </AuthPage>
  );
}
