import type { Metadata } from "next";
import { deleteRecurrenceAction } from "@/actions/recurrences";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import { CopyButton } from "@/components/ui/copy-button";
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

interface Lists {
  accounts: Account[];
  cards: CreditCard[];
  categories: Category[];
}

export default async function RecorrentesPage() {
  const [recurrences, accounts, cards, categories] = await Promise.all([
    getPrivateData<Recurrence[]>("/v1/recurrences"),
    getPrivateData<Account[]>("/v1/accounts"),
    getPrivateData<CreditCard[]>("/v1/cards"),
    getPrivateData<Category[]>("/v1/categories"),
  ]);
  const lists = { accounts, cards, categories };
  const monthly = (type: Recurrence["type"]) => recurrences
    .filter((item) => item.type === type && item.nextDate)
    .reduce((sum, item) => sum + Number(item.amount) * perMonth[item.frequency], 0);
  const pix = recurrences.filter(({ method }) => method === "pix");
  const others = recurrences.filter(({ method }) => method !== "pix");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recorrentes"
        description="Salário, aluguel, assinaturas, Pix fixos: cada data vira um lançamento quando chega."
        action={
          <div className="flex flex-col gap-2 sm:flex-row [&>*]:w-full sm:[&>*]:w-auto">
            <TransactionDialog {...lists} defaultRepeat="monthly" createLabel="Nova recorrência" />
            {accounts.length > 0 ? (
              <TransactionDialog {...lists} defaultRepeat="monthly" defaultPix createLabel="Novo Pix recorrente" />
            ) : null}
          </div>
        }
      />

      <section className="grid gap-2 sm:grid-cols-2 sm:gap-4">
        <StatCard title="Receitas fixas por mês" value={monthly("income")} tone="income" />
        <StatCard title="Despesas fixas por mês" value={monthly("expense")} tone="expense" />
      </section>

      <RecurrenceSection
        title="Pix recorrente"
        items={pix}
        lists={lists}
        empty="Nenhum Pix recorrente. Use “Novo Pix recorrente” para registrar aluguel, diarista ou mesada pagos por Pix."
      />
      <RecurrenceSection
        title="Outras recorrências"
        items={others}
        lists={lists}
        empty="Nenhuma recorrência. Em “Nova recorrência” ou no “Novo lançamento”, escolha repetir toda semana, todo mês ou todo ano."
      />
    </div>
  );
}

function RecurrenceSection({ title, items, lists, empty }: {
  title: string;
  items: Recurrence[];
  lists: Lists;
  empty: string;
}) {
  return (
    <section className={cardClass}>
      <h2 className="border-b border-emerald-50 px-4 py-3 text-base font-semibold text-emerald-950">{title}</h2>
      {items.length === 0 ? (
        <EmptyState>{empty}</EmptyState>
      ) : (
        <ul className="divide-y divide-emerald-50">
          {items.map((item) => {
            const label = item.description
              ?? (item.method === "pix" ? `Pix ${item.type === "income" ? "de" : "para"} ${item.pixRecipient}` : null)
              ?? item.categoryName
              ?? "Recorrência";
            const source = item.accountName ?? `cartão ${item.cardName}`;
            const next = item.nextDate ? `próxima ${formatDatePt(item.nextDate)}` : "encerrada";
            return (
              <ListRow
                key={item.id}
                color={item.categoryColor}
                title={label}
                subtitle={
                  <>
                    {describeFrequency(item.frequency, item.startDate)} · {source} · {next}
                    {item.pixKey ? <span className="block truncate">Chave: {item.pixKey}</span> : null}
                  </>
                }
                value={
                  <span className={item.type === "income" ? "text-emerald-700" : "text-rose-700"}>
                    <Money value={item.amount} prefix={item.type === "income" ? "+ " : "− "} />
                  </span>
                }
                actions={
                  <>
                    {item.pixKey ? <CopyButton value={item.pixKey} label={`Copiar chave Pix de ${item.pixRecipient}`} /> : null}
                    <TransactionDialog {...lists} recurrence={item} />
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
  );
}
