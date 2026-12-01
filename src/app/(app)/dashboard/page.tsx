import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Scale, TrendingUp } from "lucide-react";
import { DashboardCharts } from "@/components/dashboard/dashboard-charts";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import { EmptyState, ListRow } from "@/components/ui/list-row";
import { Money } from "@/components/ui/money";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { cardClass } from "@/components/ui/styles";
import { getPrivateData } from "@/lib/api";
import { formatMonthLabelPt, formatMonthShortPt } from "@/lib/format";
import { cn } from "@/lib/utils";
import { accountTypeLabels, type Account, type Category, type DashboardData } from "@/types/finance";

export default async function DashboardPage() {
  const [data, accounts, categories] = await Promise.all([
    getPrivateData<DashboardData>("/v1/dashboard"),
    getPrivateData<Account[]>("/v1/accounts"),
    getPrivateData<Category[]>("/v1/categories"),
  ]);
  const monthLabel = formatMonthLabelPt(data.monthKey);
  const monthlyBars = data.monthlyBars.map(({ key, income, expense }) => ({
    key,
    label: formatMonthShortPt(key),
    receitas: Number(income),
    despesas: Number(expense),
  }));
  const categoryExpenses = data.categoryExpenses.map(({ value, ...category }) => ({
    ...category,
    value: Number(value),
  }));

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Painel"
        action={<TransactionDialog accounts={accounts} categories={categories} monthKey={data.monthKey} />}
      />

      <section className="grid gap-2 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <StatCard
          title="Saldo (todas as contas)"
          value={data.balance}
          hint="Saldos iniciais + receitas − despesas"
          icon={<Scale className="h-5 w-5 text-emerald-600" aria-hidden />}
        />
        <StatCard
          title="Receitas no mês"
          value={data.monthIncome}
          hint={monthLabel}
          tone="income"
          icon={<ArrowUpRight className="h-5 w-5 text-emerald-600" aria-hidden />}
        />
        <StatCard
          title="Despesas no mês"
          value={data.monthExpense}
          hint={monthLabel}
          tone="expense"
          icon={<ArrowDownRight className="h-5 w-5 text-rose-600" aria-hidden />}
        />
        <StatCard
          title="Resultado no mês"
          value={data.monthResult}
          hint="Fluxo do mês corrente"
          icon={<TrendingUp className="h-5 w-5 text-emerald-600" aria-hidden />}
        />
      </section>

      <section className={cardClass}>
        <div className="flex items-center justify-between gap-2 border-b border-emerald-50 px-4 py-3">
          <h2 className="text-base font-semibold text-emerald-950">Saldo por conta</h2>
          <Link href="/contas" className="text-sm font-medium text-emerald-700 hover:underline">
            Gerenciar
          </Link>
        </div>
        {accounts.length === 0 ? (
          <EmptyState>Nenhuma conta cadastrada.</EmptyState>
        ) : (
          <ul className="grid divide-y divide-emerald-50 sm:grid-cols-2 sm:divide-y-0">
            {accounts.map((account) => (
              <ListRow
                key={account.id}
                title={
                  <Link href={`/transacoes?account=${account.id}`} className="hover:underline">
                    {account.name}
                  </Link>
                }
                subtitle={accountTypeLabels[account.type]}
                value={
                  <span className={cn(Number(account.balance) < 0 ? "text-rose-700" : "text-emerald-950")}>
                    <Money value={account.balance} />
                  </span>
                }
              />
            ))}
          </ul>
        )}
      </section>

      <DashboardCharts monthlyBars={monthlyBars} categoryExpenses={categoryExpenses} />
    </div>
  );
}
