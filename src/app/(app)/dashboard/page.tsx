import Link from "next/link";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, ChevronRight, Scale, TrendingUp } from "lucide-react";
import { BudgetProgress, budgetUsage } from "@/components/budgets/budget-progress";
import { DashboardCharts } from "@/components/dashboard/dashboard-charts";
import { PeriodFilter } from "@/components/dashboard/period-filter";
import { Result } from "@/components/investments/result";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import { EmptyState, ListRow } from "@/components/ui/list-row";
import { Money } from "@/components/ui/money";
import { monthParam } from "@/components/ui/month-nav";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { cardClass } from "@/components/ui/styles";
import { getPrivateData } from "@/lib/api";
import { dueDateIn, formatDatePt, formatMonthLabelPt, formatMonthShortPt } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  accountTypeLabels, type Account, type BudgetsData, type Category, type CreditCard, type DashboardData,
  type InvestmentsSummary,
} from "@/types/finance";

/** Painel do mês escolhido em ?month=AAAA-MM (o mês corrente, sem ele). Saldos e faturas são os de hoje. */
export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ month?: string | string[] }> }) {
  const month = monthParam((await searchParams).month);
  const query = month ? `?month=${month}` : "";
  const [data, accounts, cards, categories, { budgets }, investments] = await Promise.all([
    getPrivateData<DashboardData>(`/v1/dashboard${query}`),
    getPrivateData<Account[]>("/v1/accounts"),
    getPrivateData<CreditCard[]>("/v1/cards"),
    getPrivateData<Category[]>("/v1/categories"),
    getPrivateData<BudgetsData>(`/v1/budgets${query}`),
    getPrivateData<InvestmentsSummary>("/v1/investments"),
  ]);
  // Patrimônio: o saldo das contas mais o valor atual dos investimentos.
  const netWorth = Number(data.balance) + Number(investments.totals.value);
  // Os orçamentos mais apertados primeiro; o painel mostra só os cinco primeiros.
  const tightBudgets = [...budgets].sort((a, b) => budgetUsage(b).ratio - budgetUsage(a).ratio).slice(0, 5);
  const overBudget = budgets.filter((budget) => budgetUsage(budget).level === "over");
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
        description={data.monthKey === data.currentMonthKey ? undefined : `Mostrando ${monthLabel}`}
        action={
          <TransactionDialog accounts={accounts} cards={cards} categories={categories} monthKey={data.monthKey} />
        }
      />
      <PeriodFilter monthKey={data.monthKey} currentMonthKey={data.currentMonthKey} />

      <section className="grid gap-2 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <StatCard
          title="Saldo (todas as contas)"
          value={data.balance}
          hint={data.monthKey === data.currentMonthKey
            ? "Soma das contas; compras no cartão saem ao pagar a fatura"
            : "Saldo de hoje, não do mês escolhido"}
          icon={<Scale className="h-5 w-5 text-brand-600" aria-hidden />}
        />
        <StatCard
          title="Receitas no mês"
          value={data.monthIncome}
          hint={monthLabel}
          tone="income"
          icon={<ArrowUpRight className="h-5 w-5 text-brand-600" aria-hidden />}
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
          hint={monthLabel}
          icon={<TrendingUp className="h-5 w-5 text-brand-600" aria-hidden />}
        />
      </section>

      {investments.accounts.length ? (
        <Link
          href="/investimentos"
          className={cn(cardClass, "flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 transition hover:border-brand-200 sm:px-5 sm:py-4")}
        >
          <span className="flex items-center gap-2 text-sm font-medium text-slate-600">
            <TrendingUp className="h-5 w-5 text-brand-600" aria-hidden /> Investimentos
          </span>
          <span className="text-lg font-semibold tabular-nums text-navy-950"><Money value={investments.totals.value} /></span>
          <Result
            result={investments.totals.result}
            contributed={investments.totals.contributed}
            className="text-sm font-semibold"
          />
          <span className="ml-auto flex items-center gap-1 text-sm text-slate-600">
            Patrimônio <strong className="tabular-nums text-navy-950"><Money value={netWorth} /></strong>
            <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden />
          </span>
        </Link>
      ) : null}

      <section className={cardClass}>
        <div className="flex items-center justify-between gap-2 border-b border-brand-50 px-4 py-3">
          <h2 className="text-base font-semibold text-navy-950">Saldo por conta</h2>
          <Link href="/contas" className="text-sm font-medium text-brand-700 hover:underline">
            Gerenciar
          </Link>
        </div>
        {accounts.length === 0 ? (
          <EmptyState>Nenhuma conta cadastrada.</EmptyState>
        ) : (
          <ul className="grid divide-y divide-brand-50 sm:grid-cols-2 sm:divide-y-0">
            {accounts.map((account) => (
              <ListRow
                key={account.id}
                title={
                  <Link href={`/transacoes?source=account:${account.id}`} className="hover:underline">
                    {account.name}
                  </Link>
                }
                subtitle={`${accountTypeLabels[account.type]}${account.includeInTotal ? "" : " · fora do total"}`}
                value={
                  <span className={cn(Number(account.balance) < 0 ? "text-rose-700" : "text-navy-950")}>
                    <Money value={account.balance} />
                  </span>
                }
              />
            ))}
          </ul>
        )}
      </section>

      {overBudget.length > 0 ? (
        <Link
          href="/orcamentos"
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 hover:bg-rose-100"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
          <span>
            {overBudget.length === 1
              ? `O orçamento de ${overBudget[0].name} passou do teto em ${monthLabel}.`
              : `${overBudget.length} orçamentos passaram do teto em ${monthLabel}: ${overBudget.map(({ name }) => name).join(", ")}.`}
          </span>
        </Link>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={cardClass}>
          <div className="flex items-center justify-between gap-2 border-b border-brand-50 px-4 py-3">
            <h2 className="text-base font-semibold text-navy-950">Faturas atuais</h2>
            <Link href="/cartoes" className="text-sm font-medium text-brand-700 hover:underline">
              Cartões
            </Link>
          </div>
          {cards.length === 0 ? (
            <EmptyState>Nenhum cartão cadastrado.</EmptyState>
          ) : (
            <ul className="divide-y divide-brand-50">
              {cards.map((card) => (
                <ListRow
                  key={card.id}
                  title={
                    <Link href={`/cartoes/${card.id}`} className="hover:underline">
                      {card.name}
                    </Link>
                  }
                  subtitle={`Em aberto · vence ${formatDatePt(dueDateIn(card.currentInvoice, card.dueDay))}`}
                  value={<Money value={card.currentInvoiceTotal} />}
                />
              ))}
            </ul>
          )}
        </section>

        <section className={cardClass}>
          <div className="flex items-center justify-between gap-2 border-b border-brand-50 px-4 py-3">
            <h2 className="text-base font-semibold text-navy-950">Orçamentos de {monthLabel}</h2>
            <Link href={`/orcamentos${query}`} className="text-sm font-medium text-brand-700 hover:underline">
              {budgets.length === 0 ? "Criar" : "Ver todos"}
            </Link>
          </div>
          {budgets.length === 0 ? (
            <EmptyState>Defina tetos de gasto por categoria para acompanhar aqui.</EmptyState>
          ) : (
            <ul className="divide-y divide-brand-50">
              {tightBudgets.map((budget) => (
                <li key={budget.id} className="px-4 py-3">
                  <BudgetProgress budget={budget} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <DashboardCharts monthlyBars={monthlyBars} categoryExpenses={categoryExpenses} />
    </div>
  );
}
