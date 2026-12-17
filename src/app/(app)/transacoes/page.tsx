import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { TransferList } from "@/components/accounts/transfer-list";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import { TransactionDeleteButton, transactionLabel } from "@/components/transactions/transaction-row";
import { EmptyState, ListRow } from "@/components/ui/list-row";
import { monthParam } from "@/components/ui/month-nav";
import { Money } from "@/components/ui/money";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { cardClass, filterClass, secondaryButtonClass } from "@/components/ui/styles";
import { getPrivateData } from "@/lib/api";
import { formatDatePt, formatMonthLabelPt, shiftMonth } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Account, Category, CreditCard, TransactionsMonth } from "@/types/finance";

export const metadata: Metadata = { title: "Transações" };

function queryString(values: Record<string, string | undefined>) {
  const entries = Object.entries(values).filter((entry): entry is [string, string] => Boolean(entry[1]));
  return entries.length ? `?${new URLSearchParams(entries)}` : "";
}

export default async function TransacoesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const month = monthParam(params.month);
  const [accounts, cards, categories] = await Promise.all([
    getPrivateData<Account[]>("/v1/accounts"),
    getPrivateData<CreditCard[]>("/v1/cards"),
    getPrivateData<Category[]>("/v1/categories"),
  ]);
  // Filtro por origem: ?source=account:<id> ou ?source=card:<id>.
  const [kind, sourceId] = typeof params.source === "string" ? params.source.split(":") : [];
  const account = kind === "account" ? accounts.find(({ id }) => id === sourceId) : undefined;
  const card = kind === "card" ? cards.find(({ id }) => id === sourceId) : undefined;
  const source = account ? `account:${account.id}` : card ? `card:${card.id}` : undefined;
  const data = await getPrivateData<TransactionsMonth>(
    `/v1/transactions${queryString({ month, account: account?.id, card: card?.id })}`,
  );
  const { monthKey, transactions, payments, transfers, debtPayments } = data;
  const monthHref = (delta: number) =>
    `/transacoes${queryString({ month: shiftMonth(monthKey, delta), source })}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transações"
        description={`${(account ?? card) ? `${(account ?? card)?.name} · ` : ""}${formatMonthLabelPt(monthKey)}`}
        action={
          <TransactionDialog
            accounts={accounts}
            cards={cards}
            categories={categories}
            monthKey={monthKey}
            source={source}
          />
        }
      />

      <nav aria-label="Filtros" className="flex items-start gap-2">
        <Link href={monthHref(-1)} aria-label="Mês anterior" className={cn(secondaryButtonClass, "shrink-0 p-2.5")}>
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </Link>
        <form action="/transacoes" className="flex min-w-0 flex-1 flex-wrap gap-2" key={`${monthKey}-${source}`}>
          <label htmlFor="month" className="sr-only">Mês</label>
          <input
            id="month"
            name="month"
            type="month"
            defaultValue={monthKey}
            required
            className={cn(filterClass, "min-w-0 flex-1 basis-36")}
          />
          <label htmlFor="source" className="sr-only">Conta ou cartão</label>
          <select id="source" name="source" defaultValue={source ?? ""} className={cn(filterClass, "min-w-0 flex-1 basis-40")}>
            <option value="">Todas as contas e cartões</option>
            <optgroup label="Contas">
              {accounts.map(({ id, name }) => (
                <option key={id} value={`account:${id}`}>{name}</option>
              ))}
            </optgroup>
            {cards.length > 0 ? (
              <optgroup label="Cartões de crédito">
                {cards.map(({ id, name }) => (
                  <option key={id} value={`card:${id}`}>{name}</option>
                ))}
              </optgroup>
            ) : null}
          </select>
          <button type="submit" className={cn(secondaryButtonClass, "flex-1 sm:flex-none")}>Filtrar</button>
        </form>
        <Link href={monthHref(1)} aria-label="Próximo mês" className={cn(secondaryButtonClass, "shrink-0 p-2.5")}>
          <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </nav>

      <section className="grid gap-2 sm:grid-cols-3 sm:gap-4">
        <StatCard title="Receitas" value={data.income} tone="income" />
        <StatCard title="Despesas" value={data.expense} tone="expense" />
        <StatCard title="Saldo do mês" value={data.balance} />
      </section>

      <section className={cardClass}>
        {transactions.length === 0 ? (
          <EmptyState>Nenhum lançamento neste mês.</EmptyState>
        ) : (
          <ul className="divide-y divide-brand-50">
            {transactions.map((row) => {
              const label = transactionLabel(row);
              return (
                <ListRow
                  key={row.id}
                  color={row.categoryColor}
                  title={label}
                  subtitle={`${formatDatePt(row.date)} · ${row.categoryName ?? "Sem categoria"} · ${
                    row.method === "pix" ? "Pix · " : ""}${
                    row.accountName ?? `cartão ${row.cardName}`
                  }${row.recurrenceId ? " · recorrente" : ""}`}
                  value={
                    <span className={row.type === "income" ? "text-brand-700" : "text-rose-700"}>
                      <Money value={row.amount} prefix={row.type === "income" ? "+ " : "− "} />
                    </span>
                  }
                  actions={
                    <>
                      <TransactionDialog accounts={accounts} cards={cards} categories={categories} transaction={row} />
                      <TransactionDeleteButton row={row} />
                    </>
                  }
                />
              );
            })}
          </ul>
        )}
      </section>

      {payments.length > 0 ? (
        <section className={cardClass}>
          <div className="border-b border-brand-50 px-4 py-3">
            <h2 className="text-base font-semibold text-navy-950">Pagamentos de fatura</h2>
            <p className="text-xs text-slate-500">
              Saem do saldo da conta, mas não somam nas despesas: as compras já contaram no mês em que foram feitas.
            </p>
          </div>
          <ul className="divide-y divide-brand-50">
            {payments.map((payment) => (
              <ListRow
                key={payment.id}
                title={
                  <Link href={`/cartoes/${payment.cardId}?month=${payment.invoiceMonth}`} className="hover:underline">
                    Fatura {payment.cardName} · {formatMonthLabelPt(payment.invoiceMonth)}
                  </Link>
                }
                subtitle={`${formatDatePt(payment.date)} · ${payment.accountName}`}
                value={<span className="text-slate-700"><Money value={payment.amount} prefix="− " /></span>}
              />
            ))}
          </ul>
        </section>
      ) : null}

      {transfers.length > 0 ? (
        <section className={cardClass}>
          <div className="border-b border-brand-50 px-4 py-3">
            <h2 className="text-base font-semibold text-navy-950">Transferências entre contas</h2>
            <p className="text-xs text-slate-500">
              Saem de uma conta e entram em outra, sem somar nas receitas nem nas despesas.
            </p>
          </div>
          <TransferList transfers={transfers} accounts={accounts} accountId={account?.id} />
        </section>
      ) : null}

      {debtPayments.length > 0 ? (
        <section className={cardClass}>
          <div className="border-b border-brand-50 px-4 py-3">
            <h2 className="text-base font-semibold text-navy-950">Pagamentos de dívida</h2>
            <p className="text-xs text-slate-500">
              Abatem a dívida e saem do saldo da conta, mas não somam nas despesas.
            </p>
          </div>
          <ul className="divide-y divide-brand-50">
            {debtPayments.map((payment) => (
              <ListRow
                key={payment.id}
                title={<Link href="/dividas" className="hover:underline">{payment.debtName}</Link>}
                subtitle={`${formatDatePt(payment.date)} · ${payment.accountName ?? "pago por fora"}`}
                value={<span className="text-slate-700"><Money value={payment.amount} prefix={payment.accountName ? "− " : ""} /></span>}
              />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
