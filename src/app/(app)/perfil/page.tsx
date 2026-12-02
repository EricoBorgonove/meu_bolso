import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { ProfileForm } from "@/components/profile/profile-form";
import { cardClass } from "@/components/ui/styles";
import { getPrivateData } from "@/lib/api";
import type { UserProfile } from "@/types/finance";

export const metadata: Metadata = { title: "Meu perfil" };

export default async function PerfilPage() {
  const user = await getPrivateData<UserProfile>("/v1/auth/me");
  const since = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" }).format(new Date(user.createdAt));

  return (
    <div className="space-y-6">
      <PageHeader title="Meu perfil" description="Seus dados e a segurança da sua conta." />

      <section className={`${cardClass} p-5 sm:p-6`} aria-labelledby="perfil-dados">
        <h2 id="perfil-dados" className="text-lg font-semibold text-emerald-950">Dados pessoais</h2>
        <p className="mb-4 mt-1 text-sm text-slate-600">
          {user.name ? `Conta criada em ${since}.` : "Sua conta ainda não tem nome. Preencha abaixo."}
        </p>
        <ProfileForm user={user} />
      </section>
    </div>
  );
}
