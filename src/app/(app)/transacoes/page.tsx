import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { deleteTransactionAction } from "@/actions/transactions";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import { DeleteButton } from "@/components/ui/delete-button";
import { EmptyState, ListRow } from "@/components/ui/list-row";
import { Money } from "@/components/ui/money";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { cardClass, filterClass, secondaryButtonClass } from "@/components/ui/styles";
import { getPrivateData } from "@/lib/api";
import { formatDatePt, formatMonthLabelPt, shiftMonth } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Account, Category, TransactionsMonth } from "@/types/finance";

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
  const month = typeof params.month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month) ? params.month : "";
  const [accounts, categories] = await Promise.all([
    getPrivateData<Account[]>("/v1/accounts"),
    getPrivateData<Category[]>("/v1/categories"),
  ]);
  const account = accounts.find(({ id }) => id === params.account);
  const data = await getPrivateData<TransactionsMonth>(
    `/v1/transactions${queryString({ month, account: account?.id })}`,
  );
  const { monthKey, transactions } = data;
  const monthHref = (delta: number) =>
    `/transacoes${queryString({ month: shiftMonth(monthKey, delta), account: account?.id })}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transações"
        description={`${account ? `${account.name} · ` : ""}${formatMonthLabelPt(monthKey)}`}
        action={
          <TransactionDialog accounts={accounts} categories={categories} monthKey={monthKey} accountId={account?.id} />
        }
      />

      <nav aria-label="Filtros" className="flex items-start gap-2">
        <Link href={monthHref(-1)} aria-label="Mês anterior" className={cn(secondaryButtonClass, "shrink-0 p-2.5")}>
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </Link>
        <form action="/transacoes" className="flex min-w-0 flex-1 flex-wrap gap-2" key={`${monthKey}-${account?.id}`}>
          <label htmlFor="month" className="sr-only">Mês</label>
          <input
            id="month"
            name="month"
            type="month"
            defaultValue={monthKey}
            required
            className={cn(filterClass, "min-w-0 flex-1 basis-36")}
          />
          <label htmlFor="account" className="sr-only">Conta</label>
          <select id="account" name="account" defaultValue={account?.id ?? ""} className={cn(filterClass, "min-w-0 flex-1 basis-40")}>
            <option value="">Todas as contas</option>
            {accounts.map(({ id, name }) => (
              <option key={id} value={id}>{name}</option>
            ))}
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
          <ul className="divide-y divide-emerald-50">
            {transactions.map((row) => {
              const label = row.description ?? row.categoryName ?? "Lançamento";
              return (
                <ListRow
                  key={row.id}
                  color={row.categoryColor}
                  title={label}
                  subtitle={`${formatDatePt(row.date)} · ${row.categoryName ?? "Sem categoria"} · ${row.accountName}`}
                  value={
                    <span className={row.type === "income" ? "text-emerald-700" : "text-rose-700"}>
                      <Money value={row.amount} prefix={row.type === "income" ? "+ " : "− "} />
                    </span>
                  }
                  actions={
                    <>
                      <TransactionDialog accounts={accounts} categories={categories} transaction={row} />
                      <DeleteButton
                        id={row.id}
                        label={label}
                        action={deleteTransactionAction}
                        confirmMessage={`Excluir o lançamento "${label}"? Esta ação não pode ser desfeita.`}
                      />
                    </>
                  }
                />
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
