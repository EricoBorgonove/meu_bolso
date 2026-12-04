import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { UserActions } from "@/components/admin/user-actions";
import { UserBadges } from "@/components/admin/user-badges";
import { Stat } from "@/components/admin/stat";
import { describeDevice } from "@/components/profile/session-list";
import { cardClass } from "@/components/ui/styles";
import { getAdminData } from "@/lib/admin";
import { formatDateTime, formatPhone } from "@/lib/admin-format";
import { type AdminUserDetail, auditActionLabels } from "@/types/admin";

export const metadata: Metadata = { title: "Conta" };

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-slate-800">{children}</dd>
    </div>
  );
}

/** Uma conta: cadastro, uso (quantidades), aparelhos, histórico do administrador e ações. Abrir fica registrado. */
export default async function AdminContaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getAdminData<AdminUserDetail>(`/v1/admin/users/${encodeURIComponent(id)}`);

  return (
    <div className="space-y-5">
      <Link href="/admin/contas" className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Contas
      </Link>
      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-navy-950">{user.name}</h1>
        <UserBadges user={user} />
      </header>

      <section className={`${cardClass} p-5`} aria-labelledby="conta-cadastro">
        <h2 id="conta-cadastro" className="mb-3 text-base font-semibold text-navy-950">Cadastro</h2>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Item label="E-mail">{user.email}</Item>
          <Item label="E-mail secundário">
            {user.secondaryEmail ? `${user.secondaryEmail}${user.secondaryEmailVerified ? "" : " (não confirmado)"}` : "—"}
          </Item>
          <Item label="Celular">{formatPhone(user.phone)}</Item>
          <Item label="Cidade">{user.city}/{user.state}</Item>
          <Item label="CPF">{user.cpf}</Item>
          <Item label="Idade">{user.age} anos</Item>
          <Item label="Criada em">{formatDateTime(user.createdAt)}</Item>
          <Item label="Último acesso">{formatDateTime(user.lastSeenAt)}</Item>
          <Item label="Entra com">{[user.hasPassword && "senha", user.google && "Google"].filter(Boolean).join(" e ")}</Item>
          <Item label="Aceitou a política">{formatDateTime(user.termsAcceptedAt)}</Item>
          <Item label="Senhas erradas (24 h)">{user.failedLogins24h}</Item>
          {user.blockedAt ? <Item label="Bloqueada em">{formatDateTime(user.blockedAt)}</Item> : null}
        </dl>
      </section>

      <section aria-labelledby="conta-uso" className="space-y-2">
        <h2 id="conta-uso" className="text-base font-semibold text-navy-950">Uso <span className="text-sm font-normal text-slate-500">(só quantidades)</span></h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Stat label="Contas" value={user.counts.accounts} />
          <Stat label="Cartões" value={user.counts.cards} />
          <Stat label="Lançamentos" value={user.counts.transactions} />
          <Stat label="Recorrências" value={user.counts.recurrences} />
          <Stat label="Investimentos" value={user.counts.investmentAccounts} />
        </div>
      </section>

      <section className={`${cardClass} p-5`} aria-labelledby="conta-acoes">
        <h2 id="conta-acoes" className="mb-3 text-base font-semibold text-navy-950">Ações</h2>
        <UserActions user={user} />
      </section>

      <section className={`${cardClass} p-5`} aria-labelledby="conta-aparelhos">
        <h2 id="conta-aparelhos" className="mb-3 text-base font-semibold text-navy-950">Aparelhos conectados</h2>
        {user.sessionList.length ? (
          <ul className="divide-y divide-slate-100 text-sm">
            {user.sessionList.map((session) => (
              <li key={session.createdAt} className="flex flex-col py-2 sm:flex-row sm:justify-between">
                <span className="font-medium text-slate-800">{describeDevice(session.userAgent).label}</span>
                <span className="text-slate-500">IP {session.ip ?? "—"} · último uso {formatDateTime(session.lastSeenAt)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">Nenhuma sessão aberta.</p>
        )}
      </section>

      <section className={`${cardClass} p-5`} aria-labelledby="conta-historico">
        <h2 id="conta-historico" className="mb-3 text-base font-semibold text-navy-950">Histórico da administração</h2>
        <ul className="space-y-1 text-sm">
          {user.history.map((entry) => (
            <li key={entry.id} className="flex flex-col sm:flex-row sm:gap-3">
              <span className="shrink-0 tabular-nums text-slate-500">{formatDateTime(entry.createdAt)}</span>
              <span className="text-slate-800">
                {auditActionLabels[entry.action] ?? entry.action}
                {entry.details ? <span className="text-slate-500"> — {entry.details}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
