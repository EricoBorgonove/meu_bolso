import { DashboardCharts } from "@/components/dashboard/dashboard-charts";
import type { MonthlyTotals } from "@/components/dashboard/types";
import type { TransactionRow, TransactionWithCategory } from "@/types/database";
import {
  endOfMonthDate,
  monthKeyFromDate,
  startOfMonthDate,
  startOfMonthMonthsAgo,
  toISODate,
} from "@/lib/dates";
import { formatCurrencyBRL, formatMonthLabelPt } from "@/lib/format";
import { requireSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { ArrowDownRight, ArrowUpRight, Scale, TrendingUp } from "lucide-react";

function aggregateByMonth(
  rows: TransactionWithCategory[],
  monthKeys: string[],
): MonthlyTotals[] {
  const map = new Map<string, { receitas: number; despesas: number }>();
  for (const key of monthKeys) {
    map.set(key, { receitas: 0, despesas: 0 });
  }

  for (const row of rows) {
    const mk = row.date.slice(0, 7);
    if (!map.has(mk)) continue;
    const bucket = map.get(mk)!;
    if (row.type === "income") {
      bucket.receitas += Number(row.amount);
    } else {
      bucket.despesas += Number(row.amount);
    }
  }

  return monthKeys.map((key) => {
    const b = map.get(key)!;
    return {
      key,
      label: formatMonthLabelPt(key),
      receitas: b.receitas,
      despesas: b.despesas,
    };
  });
}

function categoryExpenseBreakdown(
  rows: TransactionWithCategory[],
  monthKey: string,
): { name: string; value: number; color: string }[] {
  const map = new Map<string, { value: number; color: string }>();

  for (const row of rows) {
    if (row.type !== "expense") continue;
    if (row.date.slice(0, 7) !== monthKey) continue;
    const name = row.categories?.name ?? "Sem categoria";
    const color = row.categories?.color ?? "#94a3b8";
    const prev = map.get(name);
    const amount = Number(row.amount);
    if (prev) {
      prev.value += amount;
    } else {
      map.set(name, { value: amount, color });
    }
  }

  return Array.from(map.entries())
    .map(([name, { value, color }]) => ({ name, value, color }))
    .sort((a, b) => b.value - a.value);
}

export default async function DashboardPage() {
  const { userId } = await requireSession();
  const supabase = createAdminClient();
  const now = new Date();
  const currentMonthKey = monthKeyFromDate(now);
  const rangeStart = startOfMonthMonthsAgo(5, now);
  const rangeEnd = endOfMonthDate(now);

  const monthKeys: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    const d = new Date(rangeStart.getFullYear(), rangeStart.getMonth() + i, 1);
    monthKeys.push(monthKeyFromDate(d));
  }

  const { data: txData, error: txError } = await supabase
    .from("transactions")
    .select(
      `
      id,
      user_id,
      category_id,
      amount,
      description,
      date,
      type,
      created_at,
      categories (
        id,
        name,
        color,
        type
      )
    `,
    )
    .eq("user_id", userId)
    .gte("date", toISODate(rangeStart))
    .lte("date", toISODate(rangeEnd))
    .order("date", { ascending: false });

  const transactions = (txData ?? []) as unknown as TransactionWithCategory[];

  const { data: allTimeTx } = await supabase
    .from("transactions")
    .select("amount, type")
    .eq("user_id", userId);

  const allTimeRows = (allTimeTx ?? []) as Pick<TransactionRow, "amount" | "type">[];

  let totalIncomeAll = 0;
  let totalExpenseAll = 0;
  for (const row of allTimeRows) {
    const amt = Number(row.amount);
    if (row.type === "income") totalIncomeAll += amt;
    else totalExpenseAll += amt;
  }

  const balance = totalIncomeAll - totalExpenseAll;

  const startCurrent = toISODate(startOfMonthDate(now));
  const endCurrent = toISODate(endOfMonthDate(now));

  let monthIncome = 0;
  let monthExpense = 0;
  for (const row of transactions) {
    if (row.date < startCurrent || row.date > endCurrent) continue;
    const amt = Number(row.amount);
    if (row.type === "income") monthIncome += amt;
    else monthExpense += amt;
  }

  const monthlyBars = aggregateByMonth(transactions, monthKeys);
  const categoryExpenses = categoryExpenseBreakdown(transactions, currentMonthKey);

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-emerald-950 sm:text-3xl">
          Painel
        </h1>
        <p className="text-slate-600">
          Resumo alimentado diretamente pelo Supabase (sem dados fictícios).
        </p>
        {txError ? (
          <p className="text-sm text-red-600" role="alert">
            Não foi possível carregar transações: {txError.message}
          </p>
        ) : null}
      </header>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-2xl border border-emerald-100/80 bg-white/90 p-5 shadow-sm backdrop-blur">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-slate-600">Saldo (todas as transações)</p>
            <Scale className="h-5 w-5 text-emerald-600" aria-hidden />
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-emerald-950">
            {formatCurrencyBRL(balance)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Receitas acumuladas − despesas acumuladas</p>
        </article>

        <article className="rounded-2xl border border-emerald-100/80 bg-white/90 p-5 shadow-sm backdrop-blur">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-slate-600">Receitas no mês</p>
            <ArrowUpRight className="h-5 w-5 text-emerald-600" aria-hidden />
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-emerald-700">
            {formatCurrencyBRL(monthIncome)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{formatMonthLabelPt(currentMonthKey)}</p>
        </article>

        <article className="rounded-2xl border border-emerald-100/80 bg-white/90 p-5 shadow-sm backdrop-blur">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-slate-600">Despesas no mês</p>
            <ArrowDownRight className="h-5 w-5 text-rose-600" aria-hidden />
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-rose-700">
            {formatCurrencyBRL(monthExpense)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{formatMonthLabelPt(currentMonthKey)}</p>
        </article>

        <article className="rounded-2xl border border-emerald-100/80 bg-white/90 p-5 shadow-sm backdrop-blur">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-slate-600">Resultado no mês</p>
            <TrendingUp className="h-5 w-5 text-emerald-600" aria-hidden />
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-emerald-950">
            {formatCurrencyBRL(monthIncome - monthExpense)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Fluxo do mês corrente</p>
        </article>
      </section>

      <DashboardCharts monthlyBars={monthlyBars} categoryExpenses={categoryExpenses} />

      <section className="rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/40 p-5">
        <h2 className="text-sm font-semibold text-emerald-900">Próximos passos no produto</h2>
        <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-slate-600">
          <li>Orçamentos mensais com barra de progresso por categoria (tabela `budgets`).</li>
          <li>Alertas de vencimento e recorrências — exige novas tabelas no Supabase.</li>
          <li>
            Importação OFX/CSV: esta área receberá upload e parsing; por ora apenas a estrutura de
            navegação e leitura real de `transactions`.
          </li>
        </ul>
      </section>
    </div>
  );
}
