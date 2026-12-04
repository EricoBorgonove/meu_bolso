import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";

export const metadata: Metadata = { title: "Política de privacidade" };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold text-navy-950">{title}</h2>
      <div className="space-y-2 text-sm leading-relaxed text-slate-700">{children}</div>
    </section>
  );
}

/** Política de privacidade: descreve o que o app coleta e faz com os dados, conforme a LGPD. */
export default function PrivacidadePage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-50 via-white to-slate-50 px-4 py-10">
      <article className="mx-auto max-w-2xl space-y-6 rounded-2xl border border-brand-100/80 bg-white/95 p-6 shadow-sm sm:p-8">
        <header className="space-y-1">
          
          <Link href="/" aria-label="Meu Bolso — início" className="mb-3 inline-flex"><Logo size="sm" /></Link>
          <h1 className="text-2xl font-bold tracking-tight text-navy-950">Política de privacidade</h1>
          <p className="text-sm text-slate-500">Atualizada em 4 de dezembro de 2026 (painel de administração).</p>
        </header>

        <Section title="Quais dados coletamos">
          <p>
            <strong>No cadastro:</strong> nome completo, CPF, data de nascimento, celular, cidade e estado onde
            você mora, e-mail e senha. Em <em>Meu perfil</em>, você pode cadastrar também um e-mail secundário. A senha é guardada apenas como hash (bcrypt) e não pode ser lida por ninguém.
          </p>
          <p>
            <strong>Se você entrar com o Google:</strong> recebemos do Google o seu nome, o seu e-mail e um
            identificador da conta Google. Não recebemos a sua senha do Google nem acesso a outros dados dela.
          </p>
          <p>
            <strong>No uso:</strong> as contas, cartões, categorias, lançamentos, recorrências e orçamentos que você
            registra.
          </p>
          <p>
            <strong>Dados técnicos:</strong> o endereço IP e o navegador de cada sessão aberta, e o e-mail e o IP de
            cada tentativa de login, de cadastro ou de pedido de e-mail (verificação ou nova senha).
          </p>
        </Section>

        <Section title="Para que usamos">
          <p>O CPF garante que cada pessoa tenha uma única conta. A data de nascimento confirma que você tem 18 anos ou mais.</p>
          <p>
            O e-mail é o seu login e é usado apenas para verificação da conta, avisos sobre ela (como a troca de
            e-mail) e recuperação de senha. O e-mail secundário, opcional, serve só para recuperar a senha. Não
            enviamos propaganda.
          </p>
          <p>O nome, o celular e a cidade identificam o titular da conta e servem para contato sobre ela.</p>
          <p>Os dados financeiros servem apenas para mostrar a você os seus saldos, faturas, gráficos e orçamentos.</p>
          <p>
            Os dados técnicos protegem a conta: mostram em <em>Meu perfil</em> os aparelhos conectados e permitem
            bloquear quem tenta adivinhar senhas.
          </p>
        </Section>

        <Section title="Administração">
          <p>
            Quem administra o Meu Bolso tem um painel para suporte e segurança. Ele mostra os dados do cadastro (com o
            CPF parcialmente escondido), quando a conta foi usada, os aparelhos conectados e quantos registros a conta
            tem, mas <strong>nunca</strong> os valores, lançamentos, saldos ou descrições dos seus dados financeiros. O
            administrador pode bloquear uma conta, encerrar as sessões dela e reenviar o e-mail de confirmação. Cada
            acesso e cada ação no painel ficam registrados.
          </p>
        </Section>

        <Section title="Com quem compartilhamos">
          <p>
            Com ninguém. Os dados não são vendidos nem enviados a terceiros (no login com Google, o Google só fica
            sabendo que você entrou neste site), e o site não tem anúncios nem
            rastreadores. Cada usuário vê apenas os próprios dados.
          </p>
        </Section>

        <Section title="Onde e por quanto tempo ficam guardados">
          <p>
            Os dados ficam no banco de dados do servidor que hospeda este site, fora do acesso direto da internet,
            enquanto a sua conta existir. As tentativas de login são apagadas depois de um dia, e cada sessão expira
            em 7 dias. Cópias de segurança podem manter os dados por mais tempo, até serem descartadas.
          </p>
        </Section>

        <Section title="Cookies">
          <p>
            Usamos apenas dois cookies: o da sessão, que mantém você conectado, e o que lembra se você escolheu
            ocultar os valores. Nenhum cookie é usado para publicidade ou análise.
          </p>
        </Section>

        <Section title="Seus direitos">
          <p>
            Pela Lei Geral de Proteção de Dados (Lei 13.709/2018), você pode ver e corrigir os seus dados e pedir a
            exclusão deles. Em <em>Meu perfil</em>, você corrige nome, celular e cidade, vê os aparelhos conectados
            e exclui a conta. A exclusão apaga a conta e todos os dados dela. Para outros pedidos, fale com quem
            administra este site.
          </p>
        </Section>

        <p className="border-t border-brand-50 pt-4 text-sm">
          <Link href="/auth/register" className="font-medium text-brand-700 hover:underline">Voltar ao cadastro</Link>
        </p>
      </article>
    </div>
  );
}
