import type { Metadata } from "next";
import Link from "next/link";
import { deleteAccountAction } from "@/actions/accounts";
import { AccountDialog } from "@/components/accounts/account-dialog";
import { DeleteButton } from "@/components/ui/delete-button";
import { EmptyState, ListRow } from "@/components/ui/list-row";
import { Money } from "@/components/ui/money";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { cardClass } from "@/components/ui/styles";
import { getPrivateData } from "@/lib/api";
import { cn } from "@/lib/utils";
import { accountTypeLabels, type Account } from "@/types/finance";

export const metadata: Metadata = { title: "Contas" };

export default async function ContasPage() {
  const accounts = await getPrivateData<Account[]>("/v1/accounts");
  const total = accounts.reduce((sum, account) => sum + Number(account.balance), 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Contas" description="Onde o dinheiro entra e de onde ele sai." action={<AccountDialog />} />
      <StatCard title="Saldo total" value={total} />

      <section className={cardClass}>
        {accounts.length === 0 ? (
          <EmptyState>Nenhuma conta cadastrada. Crie uma para começar a lançar receitas e despesas.</EmptyState>
        ) : (
          <ul className="divide-y divide-emerald-50">
            {accounts.map((account) => (
              <ListRow
                key={account.id}
                title={
                  <Link href={`/transacoes?source=account:${account.id}`} className="hover:text-emerald-800 hover:underline">
                    {account.name}
                  </Link>
                }
                subtitle={`${accountTypeLabels[account.type]} · ${account.transactionCount} ${
                  account.transactionCount === 1 ? "lançamento" : "lançamentos"
                }`}
                value={
                  <span className={cn(Number(account.balance) < 0 ? "text-rose-700" : "text-emerald-950")}>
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
                      confirmMessage={`Excluir a conta "${account.name}"? Só é possível excluir contas sem lançamentos.`}
                    />
                  </>
                }
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
