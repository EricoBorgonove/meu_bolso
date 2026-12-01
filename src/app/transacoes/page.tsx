import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { deleteTransactionAction } from "@/app/transacoes/actions";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import { DeleteButton } from "@/components/ui/delete-button";
import { cardClass, secondaryButtonClass } from "@/components/ui/styles";
import { getPrivateData } from "@/lib/api";
import { Money } from "@/components/ui/money";
import { formatDatePt, formatMonthLabelPt } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Account, Category, TransactionsMonth } from "@/types/finance";

export const metadata: Metadata = {
  title: "Transações",
};

const filterClass =
  "rounded-xl border border-emerald-100 bg-white px-3 py-2 text-base outline-none ring-emerald-500/30 focus:ring-2 sm:text-sm";

function shiftMonth(monthKey: string, delta: number) {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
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
  const query = (values: Record<string, string | undefined>) => {
    const entries = Object.entries(values).filter((entry): entry is [string, string] => Boolean(entry[1]));
    return entries.length ? `?${new URLSearchParams(entries)}` : "";
  };
  const data = await getPrivateData<TransactionsMonth>(
    `/v1/transactions${query({ month, account: account?.id })}`,
  );
  const { monthKey, transactions } = data;
  const monthHref = (delta: number) => `/transacoes${query({ month: shiftMonth(monthKey, delta), account: account?.id })}`;
  const totals = [
    { label: "Receitas", value: data.income, className: "text-emerald-700" },
    { label: "Despesas", value: data.expense, className: "text-rose-700" },
    {
      label: "Saldo do mês",
      value: data.balance,
      className: Number(data.balance) < 0 ? "text-rose-700" : "text-emerald-950",
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-emerald-950">Transações</h1>
          <p className="text-slate-600">
            {account ? `${account.name} · ` : ""}
            {formatMonthLabelPt(monthKey)}
          </p>
        </div>
        <TransactionDialog accounts={accounts} categories={categories} monthKey={monthKey} accountId={account?.id} />
      </header>

      <nav aria-label="Filtros" className="flex flex-wrap items-center gap-2">
        <Link href={monthHref(-1)} aria-label="Mês anterior" className={cn(secondaryButtonClass, "p-2.5")}>
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </Link>
        <form action="/transacoes" className="flex flex-wrap items-center gap-2" key={`${monthKey}-${account?.id}`}>
          <label htmlFor="month" className="sr-only">Mês</label>
          <input id="month" name="month" type="month" defaultValue={monthKey} required className={filterClass} />
          <label htmlFor="account" className="sr-only">Conta</label>
          <select id="account" name="account" defaultValue={account?.id ?? ""} className={filterClass}>
            <option value="">Todas as contas</option>
            {accounts.map(({ id, name }) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>
          <button type="submit" className={secondaryButtonClass}>Filtrar</button>
        </form>
        <Link href={monthHref(1)} aria-label="Próximo mês" className={cn(secondaryButtonClass, "p-2.5")}>
          <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </nav>

      <section className="grid grid-cols-3 gap-2 sm:gap-4">
        {totals.map(({ label, value, className }) => (
          <article key={label} className={cn(cardClass, "p-3 sm:p-5")}>
            <p className="text-xs font-medium text-slate-600 sm:text-sm">{label}</p>
            <p className={cn("mt-1 text-sm font-semibold tabular-nums sm:mt-2 sm:text-2xl", className)}>
              <Money value={value} />
            </p>
          </article>
        ))}
      </section>

      <section className={cardClass}>
        {transactions.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-slate-500">Nenhum lançamento neste mês.</p>
        ) : (
          <ul className="divide-y divide-emerald-50">
            {transactions.map((row) => {
              const label = row.description ?? row.categoryName ?? "Lançamento";
              return (
                <li key={row.id} className="flex items-center gap-3 px-4 py-3">
                  <span
                    className="h-9 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: row.categoryColor ?? "#94a3b8" }}
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">{label}</p>
                    <p className="truncate text-xs text-slate-500">
                      {formatDatePt(row.date)} · {row.categoryName ?? "Sem categoria"} · {row.accountName}
                    </p>
                  </div>
                  <p
                    className={cn(
                      "shrink-0 text-sm font-semibold tabular-nums",
                      row.type === "income" ? "text-emerald-700" : "text-rose-700",
                    )}
                  >
                    <Money value={row.amount} prefix={row.type === "income" ? "+ " : "− "} />
                  </p>
                  <div className="flex shrink-0 items-center">
                    <TransactionDialog accounts={accounts} categories={categories} transaction={row} />
                    <DeleteButton
                      id={row.id}
                      label={label}
                      action={deleteTransactionAction}
                      confirmMessage={`Excluir o lançamento "${label}"? Esta ação não pode ser desfeita.`}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
