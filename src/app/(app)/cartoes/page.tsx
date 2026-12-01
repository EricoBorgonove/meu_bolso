import type { Metadata } from "next";
import Link from "next/link";
import { CreditCard as CardIcon } from "lucide-react";
import { deleteCardAction } from "@/actions/cards";
import { CardDialog } from "@/components/cards/card-dialog";
import { CardLimit } from "@/components/cards/card-limit";
import { DeleteButton } from "@/components/ui/delete-button";
import { EmptyState } from "@/components/ui/list-row";
import { Money } from "@/components/ui/money";
import { PageHeader } from "@/components/ui/page-header";
import { cardClass } from "@/components/ui/styles";
import { getPrivateData } from "@/lib/api";
import { dueDateIn, formatDatePt } from "@/lib/format";
import type { CreditCard } from "@/types/finance";

export const metadata: Metadata = { title: "Cartões" };

export default async function CartoesPage() {
  const cards = await getPrivateData<CreditCard[]>("/v1/cards");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cartões de crédito"
        description="Compras no cartão entram na fatura e saem da conta quando você paga."
        action={<CardDialog />}
      />

      {cards.length === 0 ? (
        <section className={cardClass}>
          <EmptyState>Nenhum cartão cadastrado. Cadastre um para lançar compras e acompanhar as faturas.</EmptyState>
        </section>
      ) : (
        <section className="grid gap-4 md:grid-cols-2">
          {cards.map((card) => (
            <article key={card.id} className={`${cardClass} space-y-4 p-4 sm:p-5`}>
              <header className="flex items-start gap-3">
                <span className="rounded-xl bg-emerald-50 p-2 text-emerald-700" aria-hidden>
                  <CardIcon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-semibold text-emerald-950">
                    <Link href={`/cartoes/${card.id}`} className="hover:underline">{card.name}</Link>
                  </h2>
                  <p className="text-xs text-slate-500">Fecha dia {card.closingDay} · vence dia {card.dueDay}</p>
                </div>
                <div className="-mr-2 -mt-1 flex shrink-0 items-center">
                  <CardDialog card={card} />
                  <DeleteButton
                    id={card.id}
                    label={card.name}
                    action={deleteCardAction}
                    confirmMessage={`Excluir o cartão "${card.name}"? Só é possível excluir cartões sem compras nem pagamentos.`}
                  />
                </div>
              </header>
              <Link
                href={`/cartoes/${card.id}`}
                className="flex items-center justify-between gap-3 rounded-xl bg-emerald-50/60 px-3 py-2.5 hover:bg-emerald-50"
              >
                <span className="text-sm text-slate-600">
                  Em aberto na fatura atual
                  <span className="block text-xs text-slate-500">
                    vence {formatDatePt(dueDateIn(card.currentInvoice, card.dueDay))}
                  </span>
                </span>
                <span className="text-lg font-semibold tabular-nums text-emerald-950">
                  <Money value={card.currentInvoiceTotal} />
                </span>
              </Link>
              <CardLimit card={card} />
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
