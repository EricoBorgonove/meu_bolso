import type { Metadata } from "next";
import { deleteRecurrenceAction } from "@/actions/recurrences";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import { DeleteButton } from "@/components/ui/delete-button";
import { EmptyState, ListRow } from "@/components/ui/list-row";
import { Money } from "@/components/ui/money";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { cardClass } from "@/components/ui/styles";
import { getPrivateData } from "@/lib/api";
import { describeFrequency, formatDatePt } from "@/lib/format";
import type { Account, Category, CreditCard, Recurrence } from "@/types/finance";

export const metadata: Metadata = { title: "Recorrentes" };

/** Quanto a recorrência pesa num mês médio: semanal × 52 ÷ 12, anual ÷ 12. */
const perMonth = { weekly: 52 / 12, monthly: 1, yearly: 1 / 12 };

export default async function RecorrentesPage() {
  const [recurrences, accounts, cards, categories] = await Promise.all([
    getPrivateData<Recurrence[]>("/v1/recurrences"),
    getPrivateData<Account[]>("/v1/accounts"),
    getPrivateData<CreditCard[]>("/v1/cards"),
    getPrivateData<Category[]>("/v1/categories"),
  ]);
  const monthly = (type: Recurrence["type"]) => recurrences
    .filter((item) => item.type === type && item.nextDate)
    .reduce((sum, item) => sum + Number(item.amount) * perMonth[item.frequency], 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recorrentes"
        description="Salário, aluguel, assinaturas: cada data vira um lançamento quando chega."
        action={
          <TransactionDialog
            accounts={accounts}
            cards={cards}
            categories={categories}
            defaultRepeat="monthly"
            createLabel="Nova recorrência"
          />
        }
      />

      <section className="grid gap-2 sm:grid-cols-2 sm:gap-4">
        <StatCard title="Receitas fixas por mês" value={monthly("income")} tone="income" />
        <StatCard title="Despesas fixas por mês" value={monthly("expense")} tone="expense" />
      </section>

      <section className={cardClass}>
        {recurrences.length === 0 ? (
          <EmptyState>
            Nenhuma recorrência. Em “Nova recorrência” ou no “Novo lançamento”, escolha repetir toda semana, todo mês ou
            todo ano.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-emerald-50">
            {recurrences.map((item) => {
              const label = item.description ?? item.categoryName ?? "Recorrência";
              const source = item.accountName ?? `cartão ${item.cardName}`;
              const next = item.nextDate ? `próxima ${formatDatePt(item.nextDate)}` : "encerrada";
              return (
                <ListRow
                  key={item.id}
                  color={item.categoryColor}
                  title={label}
                  subtitle={`${describeFrequency(item.frequency, item.startDate)} · ${source} · ${next}`}
                  value={
                    <span className={item.type === "income" ? "text-emerald-700" : "text-rose-700"}>
                      <Money value={item.amount} prefix={item.type === "income" ? "+ " : "− "} />
                    </span>
                  }
                  actions={
                    <>
                      <TransactionDialog accounts={accounts} cards={cards} categories={categories} recurrence={item} />
                      <DeleteButton
                        id={item.id}
                        label={label}
                        action={deleteRecurrenceAction}
                        confirmMessage={`Encerrar a recorrência "${label}"? Os ${item.transactionCount} lançamentos já feitos continuam.`}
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
