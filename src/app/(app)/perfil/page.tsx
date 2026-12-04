import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { DeleteAccountForm } from "@/components/profile/delete-account-form";
import { EmailSection } from "@/components/profile/email-section";
import { GoogleSection } from "@/components/profile/google-section";
import { PasswordForm } from "@/components/profile/password-form";
import { ProfileForm } from "@/components/profile/profile-form";
import { SessionList } from "@/components/profile/session-list";
import { cardClass } from "@/components/ui/styles";
import { getPrivateData } from "@/lib/api";
import { googleEnabled } from "@/lib/google";
import type { SessionInfo, UserProfile } from "@/types/finance";

export const metadata: Metadata = { title: "Meu perfil" };

export default async function PerfilPage() {
  const [user, sessions, withGoogle] = await Promise.all([
    getPrivateData<UserProfile>("/v1/auth/me"),
    getPrivateData<SessionInfo[]>("/v1/auth/sessions"),
    googleEnabled(),
  ]);
  const since = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" }).format(new Date(user.createdAt));

  return (
    <div className="space-y-6">
      <PageHeader title="Meu perfil" description="Seus dados e a segurança da sua conta." />

      <section className={`${cardClass} p-5 sm:p-6`} aria-labelledby="perfil-dados">
        <h2 id="perfil-dados" className="text-lg font-semibold text-navy-950">Dados pessoais</h2>
        <p className="mb-4 mt-1 text-sm text-slate-600">
          Conta criada em {since}.
        </p>
        <ProfileForm user={user} />
      </section>

      <section className={`${cardClass} p-5 sm:p-6`} aria-labelledby="perfil-email">
        <h2 id="perfil-email" className="mb-4 text-lg font-semibold text-navy-950">E-mail</h2>
        <EmailSection user={user} />
      </section>

      <section className={`${cardClass} p-5 sm:p-6`} aria-labelledby="perfil-senha">
        <h2 id="perfil-senha" className="text-lg font-semibold text-navy-950">Senha</h2>
        <p className="mb-4 mt-1 text-sm text-slate-600">
          {user.hasPassword
            ? "Ao trocar a senha, os outros aparelhos saem da conta; este continua conectado."
            : "Sua conta entra pelo Google e ainda não tem senha. Defina uma para entrar também com e-mail e senha."}
        </p>
        <PasswordForm hasPassword={user.hasPassword} />
      </section>

      {withGoogle || user.googleLinked ? (
        <section className={`${cardClass} p-5 sm:p-6`} aria-labelledby="perfil-google">
          <h2 id="perfil-google" className="mb-3 text-lg font-semibold text-navy-950">Conta Google</h2>
          <GoogleSection user={user} />
        </section>
      ) : null}

      <section className={`${cardClass} p-5 sm:p-6`} aria-labelledby="perfil-sessoes">
        <h2 id="perfil-sessoes" className="text-lg font-semibold text-navy-950">Aparelhos conectados</h2>
        <p className="mb-4 mt-1 text-sm text-slate-600">
          Onde sua conta está aberta. Se não reconhecer um aparelho, encerre a sessão e troque a senha.
        </p>
        <SessionList sessions={sessions} />
      </section>

      <section className={`${cardClass} border-rose-200 p-5 sm:p-6`} aria-labelledby="perfil-excluir">
        <h2 id="perfil-excluir" className="text-lg font-semibold text-rose-800">Excluir conta</h2>
        <p className="mb-4 mt-1 text-sm text-slate-600">
          Apaga a sua conta e todos os dados financeiros dela, em todos os aparelhos. Não é possível desfazer.
        </p>
        <DeleteAccountForm hasPassword={user.hasPassword} />
      </section>
    </div>
  );
}
