import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Scale, TrendingUp } from "lucide-react";
import { DashboardCharts } from "@/components/dashboard/dashboard-charts";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import { cardClass } from "@/components/ui/styles";
import { getPrivateData } from "@/lib/api";
import { Money } from "@/components/ui/money";
import { formatMonthLabelPt } from "@/lib/format";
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
    label: formatMonthLabelPt(key),
    receitas: Number(income),
    despesas: Number(expense),
  }));
  const categoryExpenses = data.categoryExpenses.map(({ value, ...category }) => ({
    ...category,
    value: Number(value),
  }));
  const cards = [
    {
      title: "Saldo (todas as contas)",
      value: data.balance,
      hint: "Saldos iniciais + receitas − despesas",
      icon: <Scale className="h-5 w-5 text-emerald-600" aria-hidden />,
      className: "text-emerald-950",
    },
    {
      title: "Receitas no mês",
      value: data.monthIncome,
      hint: monthLabel,
      icon: <ArrowUpRight className="h-5 w-5 text-emerald-600" aria-hidden />,
      className: "text-emerald-700",
    },
    {
      title: "Despesas no mês",
      value: data.monthExpense,
      hint: monthLabel,
      icon: <ArrowDownRight className="h-5 w-5 text-rose-600" aria-hidden />,
      className: "text-rose-700",
    },
    {
      title: "Resultado no mês",
      value: data.monthResult,
      hint: "Fluxo do mês corrente",
      icon: <TrendingUp className="h-5 w-5 text-emerald-600" aria-hidden />,
      className: "text-emerald-950",
    },
  ];

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight text-emerald-950 sm:text-3xl">Painel</h1>
        <TransactionDialog accounts={accounts} categories={categories} monthKey={data.monthKey} />
      </header>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ title, value, hint, icon, className }) => (
          <article key={title} className={cn(cardClass, "p-5")}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-slate-600">{title}</p>
              {icon}
            </div>
            <p className={cn("mt-3 text-2xl font-semibold tabular-nums", className)}>
              <Money value={value} />
            </p>
            <p className="mt-1 text-xs text-slate-500">{hint}</p>
          </article>
        ))}
      </section>

      <section className={cn(cardClass, "p-5")}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-emerald-950">Saldo por conta</h2>
          <Link href="/contas" className="text-sm font-medium text-emerald-700 hover:underline">
            Gerenciar contas
          </Link>
        </div>
        {accounts.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">Nenhuma conta cadastrada.</p>
        ) : (
          <ul className="mt-3 grid gap-x-6 sm:grid-cols-2">
            {accounts.map((account) => (
              <li key={account.id} className="flex items-center justify-between gap-3 border-b border-emerald-50 py-2 last:border-0">
                <Link href={`/transacoes?account=${account.id}`} className="min-w-0 hover:underline">
                  <span className="block truncate text-sm font-medium text-slate-800">{account.name}</span>
                  <span className="block text-xs text-slate-500">{accountTypeLabels[account.type]}</span>
                </Link>
                <span
                  className={cn(
                    "shrink-0 text-sm font-semibold tabular-nums",
                    Number(account.balance) < 0 ? "text-rose-700" : "text-emerald-950",
                  )}
                >
                  <Money value={account.balance} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <DashboardCharts monthlyBars={monthlyBars} categoryExpenses={categoryExpenses} />
    </div>
  );
}
