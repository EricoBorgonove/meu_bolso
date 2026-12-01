import { DashboardCharts } from "@/components/dashboard/dashboard-charts";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import type { Category, DashboardData } from "@/types/finance";
import { getPrivateData } from "@/lib/api";
import { formatCurrencyBRL, formatMonthLabelPt } from "@/lib/format";
import { ArrowDownRight, ArrowUpRight, Scale, TrendingUp } from "lucide-react";

export default async function DashboardPage() {
  const [data, categories] = await Promise.all([
    getPrivateData<DashboardData>("/v1/dashboard"),
    getPrivateData<Category[]>("/v1/categories"),
  ]);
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

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight text-emerald-950 sm:text-3xl">
          Painel
        </h1>
        <TransactionDialog categories={categories} monthKey={data.monthKey} />
      </header>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-2xl border border-emerald-100/80 bg-white/90 p-5 shadow-sm backdrop-blur">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-slate-600">Saldo (todas as transações)</p>
            <Scale className="h-5 w-5 text-emerald-600" aria-hidden />
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-emerald-950">
            {formatCurrencyBRL(Number(data.balance))}
          </p>
          <p className="mt-1 text-xs text-slate-500">Receitas acumuladas − despesas acumuladas</p>
        </article>

        <article className="rounded-2xl border border-emerald-100/80 bg-white/90 p-5 shadow-sm backdrop-blur">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-slate-600">Receitas no mês</p>
            <ArrowUpRight className="h-5 w-5 text-emerald-600" aria-hidden />
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-emerald-700">
            {formatCurrencyBRL(Number(data.monthIncome))}
          </p>
          <p className="mt-1 text-xs text-slate-500">{formatMonthLabelPt(data.monthKey)}</p>
        </article>

        <article className="rounded-2xl border border-emerald-100/80 bg-white/90 p-5 shadow-sm backdrop-blur">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-slate-600">Despesas no mês</p>
            <ArrowDownRight className="h-5 w-5 text-rose-600" aria-hidden />
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-rose-700">
            {formatCurrencyBRL(Number(data.monthExpense))}
          </p>
          <p className="mt-1 text-xs text-slate-500">{formatMonthLabelPt(data.monthKey)}</p>
        </article>

        <article className="rounded-2xl border border-emerald-100/80 bg-white/90 p-5 shadow-sm backdrop-blur">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-slate-600">Resultado no mês</p>
            <TrendingUp className="h-5 w-5 text-emerald-600" aria-hidden />
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-emerald-950">
            {formatCurrencyBRL(Number(data.monthResult))}
          </p>
          <p className="mt-1 text-xs text-slate-500">Fluxo do mês corrente</p>
        </article>
      </section>

      <DashboardCharts monthlyBars={monthlyBars} categoryExpenses={categoryExpenses} />
    </div>
  );
}
