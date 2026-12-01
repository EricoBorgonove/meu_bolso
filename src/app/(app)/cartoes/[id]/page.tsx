import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { deletePaymentAction } from "@/actions/cards";
import { deleteTransactionAction } from "@/actions/transactions";
import { CardDialog } from "@/components/cards/card-dialog";
import { CardLimit } from "@/components/cards/card-limit";
import { InvoiceStatus } from "@/components/cards/invoice-status";
import { PaymentDialog } from "@/components/cards/payment-dialog";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import { DeleteButton } from "@/components/ui/delete-button";
import { EmptyState, ListRow } from "@/components/ui/list-row";
import { Money } from "@/components/ui/money";
import { MonthNav, monthParam } from "@/components/ui/month-nav";
import { StatCard } from "@/components/ui/stat-card";
import { cardClass } from "@/components/ui/styles";
import { findPrivateData, getPrivateData } from "@/lib/api";
import { formatDatePt, formatMonthLabelPt } from "@/lib/format";
import type { Account, Category, CreditCard, Invoice } from "@/types/finance";

export const metadata: Metadata = { title: "Fatura do cartão" };

export default async function FaturaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const month = monthParam((await searchParams).month);
  const [invoice, accounts, cards, categories] = await Promise.all([
    findPrivateData<Invoice>(`/v1/cards/${id}/invoice${month ? `?month=${month}` : ""}`),
    getPrivateData<Account[]>("/v1/accounts"),
    getPrivateData<CreditCard[]>("/v1/cards"),
    getPrivateData<Category[]>("/v1/categories"),
  ]);
  if (!invoice) notFound();
  const { card, monthKey } = invoice;
  const owed = Number(invoice.remaining) > 0;

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <Link href="/cartoes" className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700 hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Cartões
        </Link>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-center gap-1">
            <h1 className="truncate text-2xl font-bold tracking-tight text-emerald-950 sm:text-3xl">{card.name}</h1>
            <CardDialog card={card} />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row [&>*]:w-full sm:[&>*]:w-auto">
            <TransactionDialog
              accounts={accounts}
              cards={cards}
              categories={categories}
              source={`card:${card.id}`}
              createLabel="Nova compra"
            />
            {owed && accounts.length > 0 ? (
              <PaymentDialog cardId={card.id} invoiceMonth={monthKey} remaining={invoice.remaining} accounts={accounts} />
            ) : null}
          </div>
        </div>
      </header>

      <MonthNav
        monthKey={monthKey}
        label={`Fatura de ${formatMonthLabelPt(monthKey)}`}
        href={(value) => `/cartoes/${card.id}?month=${value}`}
      />

      <section className={`${cardClass} space-y-4 p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-slate-600">
            Fecha em <strong className="font-semibold text-slate-800">{formatDatePt(invoice.closingDate)}</strong>
            {" · "}vence em <strong className="font-semibold text-slate-800">{formatDatePt(invoice.dueDate)}</strong>
          </p>
          <InvoiceStatus status={invoice.status} />
        </div>
        <CardLimit card={card} />
      </section>

      <section className="grid gap-2 sm:grid-cols-3 sm:gap-4">
        <StatCard title="Total da fatura" value={invoice.total} tone="expense" />
        <StatCard title="Pago" value={invoice.paid} tone="income" />
        <StatCard title="Falta pagar" value={invoice.remaining} tone={owed ? "expense" : "neutral"} />
      </section>

      <section className={cardClass}>
        <h2 className="border-b border-emerald-50 px-4 py-3 text-base font-semibold text-emerald-950">Compras</h2>
        {invoice.transactions.length === 0 ? (
          <EmptyState>Nenhuma compra nesta fatura.</EmptyState>
        ) : (
          <ul className="divide-y divide-emerald-50">
            {invoice.transactions.map((row) => {
              const label = row.description ?? row.categoryName ?? "Compra";
              return (
                <ListRow
                  key={row.id}
                  color={row.categoryColor}
                  title={label}
                  subtitle={`${formatDatePt(row.date)} · ${row.categoryName ?? "Sem categoria"}`}
                  value={<span className="text-rose-700"><Money value={row.amount} /></span>}
                  actions={
                    <>
                      <TransactionDialog accounts={accounts} cards={cards} categories={categories} transaction={row} />
                      <DeleteButton
                        id={row.id}
                        label={label}
                        action={deleteTransactionAction}
                        confirmMessage={`Excluir a compra "${label}"? Esta ação não pode ser desfeita.`}
                      />
                    </>
                  }
                />
              );
            })}
          </ul>
        )}
      </section>

      {invoice.payments.length > 0 ? (
        <section className={cardClass}>
          <h2 className="border-b border-emerald-50 px-4 py-3 text-base font-semibold text-emerald-950">Pagamentos</h2>
          <ul className="divide-y divide-emerald-50">
            {invoice.payments.map((payment) => (
              <ListRow
                key={payment.id}
                title={`Pago com ${payment.accountName}`}
                subtitle={formatDatePt(payment.date)}
                value={<span className="text-emerald-700"><Money value={payment.amount} /></span>}
                actions={
                  <DeleteButton
                    id={payment.id}
                    label={`pagamento de ${formatDatePt(payment.date)}`}
                    action={deletePaymentAction}
                    extraFields={{ cardId: card.id }}
                    confirmMessage="Excluir este pagamento? O valor volta para o saldo da conta."
                  />
                }
              />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
