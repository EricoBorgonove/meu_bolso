import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, TrendingUp } from "lucide-react";
import { Allocation } from "@/components/investments/allocation";
import { InvestmentAccountDialog } from "@/components/investments/investment-account-dialog";
import { Result } from "@/components/investments/result";
import { EmptyState } from "@/components/ui/list-row";
import { Money } from "@/components/ui/money";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { cardClass } from "@/components/ui/styles";
import { getPrivateData } from "@/lib/api";
import type { InvestmentsSummary } from "@/types/finance";

export const metadata: Metadata = { title: "Investimentos" };

export default async function InvestimentosPage() {
  const { totals, accounts, allocation } = await getPrivateData<InvestmentsSummary>("/v1/investments");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Investimentos"
        description="Suas contas de investimento, os ativos dentro delas e quanto cada um rendeu."
        action={<InvestmentAccountDialog />}
      />

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Resumo">
        <StatCard title="Valor atual" value={totals.value} tone="neutral" hint="Pela última cotação ou valor informado" />
        <StatCard title="Investido" value={totals.invested} tone="neutral" hint="Aportes menos resgates" />
        <StatCard title="Resultado" value={totals.result} hint="Valorização, vendas e proventos" />
        <StatCard title="Proventos" value={totals.income} tone="income" hint="Dividendos, JCP e rendimentos recebidos" />
      </section>

      {accounts.length === 0 ? (
        <section className={cardClass}>
          <EmptyState>
            Nenhuma conta de investimento. Crie uma para cada corretora ou banco e cadastre nela suas ações, FIIs,
            renda fixa e outros investimentos.
          </EmptyState>
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
          <section className="grid content-start gap-4 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2" aria-label="Contas de investimento">
            {accounts.map((account) => (
              <Link
                key={account.id}
                href={`/investimentos/${account.id}`}
                className={`${cardClass} group block space-y-3 p-4 transition hover:border-brand-200 sm:p-5`}
              >
                <header className="flex items-start gap-3">
                  <span className="rounded-xl bg-brand-50 p-2 text-brand-700" aria-hidden>
                    <TrendingUp className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-semibold text-navy-950 group-hover:underline">{account.name}</h2>
                    <p className="truncate text-xs text-slate-500">
                      {[account.institution, `${account.assetCount} ${account.assetCount === 1 ? "ativo" : "ativos"}`]
                        .filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" aria-hidden />
                </header>
                <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
                  <p className="text-xl font-semibold tabular-nums text-navy-950"><Money value={account.totals.value} /></p>
                  <Result result={account.totals.result} contributed={account.totals.contributed} className="text-sm font-semibold" />
                </div>
              </Link>
            ))}
          </section>

          <section className={`${cardClass} h-fit space-y-4 p-4 sm:p-5`} aria-labelledby="alocacao">
            <h2 id="alocacao" className="font-semibold text-navy-950">Distribuição por tipo</h2>
            {allocation.length ? (
              <Allocation allocation={allocation} />
            ) : (
              <p className="text-sm text-slate-500">Registre aportes para ver a distribuição.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
