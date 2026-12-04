import type { Metadata } from "next";
import Link from "next/link";
import { Stat } from "@/components/admin/stat";
import { PageHeader } from "@/components/ui/page-header";
import { cardClass } from "@/components/ui/styles";
import { getAdminData } from "@/lib/admin";
import { percent } from "@/lib/admin-format";
import { formatMonthShortPt } from "@/lib/format";
import type { AdminOverview } from "@/types/admin";

export const metadata: Metadata = { title: "Visão geral" };

export default async function AdminOverviewPage() {
  const data = await getAdminData<AdminOverview>("/v1/admin/overview");
  const busiest = Math.max(1, ...data.signups.map(({ count }) => count));

  return (
    <div className="space-y-6">
      <PageHeader title="Visão geral" description="Situação das contas do Meu Bolso. Nenhum dado financeiro aparece aqui." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Contas" value={data.total} detail={`${data.new30} ${data.new30 === 1 ? "nova" : "novas"} em 30 dias`} />
        <Stat label="Ativas (30 dias)" value={data.active30} detail={`${data.active7} em 7 dias · ${data.active1} hoje`} />
        <Stat label="E-mail confirmado" value={percent(data.verified, data.total)} detail={`${data.verified} de ${data.total}`} />
        <Stat label="Sessões abertas" value={data.openSessions} />
        <Stat label="Entram com Google" value={data.google} />
        <Stat label="Com e-mail secundário" value={data.withSecondary} />
        <Stat label="Bloqueadas" value={data.blocked} detail={data.blocked ? <Link href="/admin/contas?status=blocked" className="text-brand-700 hover:underline">Ver contas</Link> : null} />
        <Stat label="Senhas erradas (24 h)" value={data.failedLogins24h} detail="Tentativas de login de usuários" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={`${cardClass} p-5`} aria-labelledby="admin-cadastros">
          <h2 id="admin-cadastros" className="mb-3 text-base font-semibold text-navy-950">Cadastros por mês</h2>
          <table className="w-full text-sm">
            <tbody>
              {data.signups.map(({ month, count }) => (
                <tr key={month}>
                  <th scope="row" className="w-20 py-1 pr-3 text-left font-normal capitalize text-slate-600">{formatMonthShortPt(month)}</th>
                  <td className="py-1">
                    <span className="flex items-center gap-2">
                      <span className="h-2.5 rounded-full bg-brand-500" style={{ width: `${(count / busiest) * 75}%` }} aria-hidden />
                      <span className="tabular-nums text-slate-800">{count}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className={`${cardClass} p-5`} aria-labelledby="admin-estados">
          <h2 id="admin-estados" className="mb-3 text-base font-semibold text-navy-950">Contas por estado</h2>
          {data.states.length ? (
            <ul className="grid grid-cols-3 gap-2 text-sm sm:grid-cols-4">
              {data.states.map(({ state, count }) => (
                <li key={state} className="flex justify-between rounded-lg bg-slate-50 px-3 py-1.5">
                  <span className="font-medium text-slate-700">{state}</span>
                  <span className="tabular-nums text-slate-900">{count}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">Nenhuma conta ainda.</p>
          )}
        </section>
      </div>
    </div>
  );
}
