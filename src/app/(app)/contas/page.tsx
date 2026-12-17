import type { Metadata } from "next";
import Link from "next/link";
import { deleteAccountAction } from "@/actions/accounts";
import { AccountDialog } from "@/components/accounts/account-dialog";
import { TransferDialog } from "@/components/accounts/transfer-dialog";
import { TransferList } from "@/components/accounts/transfer-list";
import { DeleteButton } from "@/components/ui/delete-button";
import { EmptyState, ListRow } from "@/components/ui/list-row";
import { Money } from "@/components/ui/money";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { cardClass } from "@/components/ui/styles";
import { getPrivateData } from "@/lib/api";
import { cn } from "@/lib/utils";
import { accountTypeLabels, type Account, type Transfer } from "@/types/finance";

export const metadata: Metadata = { title: "Contas" };

export default async function ContasPage() {
  const [accounts, transfers] = await Promise.all([
    getPrivateData<Account[]>("/v1/accounts"),
    getPrivateData<Transfer[]>("/v1/transfers"),
  ]);
  const total = accounts
    .filter(({ includeInTotal }) => includeInTotal)
    .reduce((sum, account) => sum + Number(account.balance), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contas"
        description="Onde o dinheiro entra e de onde ele sai."
        action={
          <div className="flex gap-2 [&>button]:flex-1 sm:[&>button]:flex-none">
            {accounts.length >= 2 ? <TransferDialog accounts={accounts} /> : null}
            <AccountDialog />
          </div>
        }
      />
      <StatCard title="Saldo total" value={total} />
      {accounts.some(({ includeInTotal }) => !includeInTotal) ? (
        <p className="-mt-4 text-xs text-slate-500">Não soma as contas marcadas como fora do total.</p>
      ) : null}

      <section className={cardClass}>
        {accounts.length === 0 ? (
          <EmptyState>Nenhuma conta cadastrada. Crie uma para começar a lançar receitas e despesas.</EmptyState>
        ) : (
          <ul className="divide-y divide-brand-50">
            {accounts.map((account) => (
              <ListRow
                key={account.id}
                title={
                  <Link href={`/transacoes?source=account:${account.id}`} className="hover:text-brand-800 hover:underline">
                    {account.name}
                  </Link>
                }
                subtitle={`${accountTypeLabels[account.type]} · ${account.transactionCount} ${
                  account.transactionCount === 1 ? "lançamento" : "lançamentos"
                }${account.includeInTotal ? "" : " · fora do total"}`}
                value={
                  <span className={cn(Number(account.balance) < 0 ? "text-rose-700" : "text-navy-950")}>
                    <Money value={account.balance} />
                  </span>
                }
                actions={
                  <>
                    <AccountDialog account={account} />
                    <DeleteButton
                      id={account.id}
                      label={account.name}
                      action={deleteAccountAction}
                      confirmMessage={`Excluir a conta "${account.name}"? Só é possível excluir contas sem lançamentos nem transferências.`}
                    />
                  </>
                }
              />
            ))}
          </ul>
        )}
      </section>

      {transfers.length > 0 ? (
        <section className={cardClass}>
          <div className="border-b border-brand-50 px-4 py-3">
            <h2 className="text-base font-semibold text-navy-950">Transferências recentes</h2>
            <p className="text-xs text-slate-500">
              Movem dinheiro entre as suas contas. Não são receita nem despesa; o saldo total só muda quando uma das contas está fora do total.
            </p>
          </div>
          <TransferList transfers={transfers} accounts={accounts} />
        </section>
      ) : null}
    </div>
  );
}
