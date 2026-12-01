import type { Metadata } from "next";
import Link from "next/link";
import { deleteAccountAction } from "@/app/contas/actions";
import { AccountDialog } from "@/components/accounts/account-dialog";
import { DeleteButton } from "@/components/ui/delete-button";
import { cardClass } from "@/components/ui/styles";
import { getPrivateData } from "@/lib/api";
import { formatCurrencyBRL } from "@/lib/format";
import { cn } from "@/lib/utils";
import { accountTypeLabels, type Account } from "@/types/finance";

export const metadata: Metadata = { title: "Contas" };

export default async function ContasPage() {
  const accounts = await getPrivateData<Account[]>("/v1/accounts");
  const total = accounts.reduce((sum, account) => sum + Number(account.balance), 0);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-emerald-950">Contas</h1>
          <p className="text-slate-600">Onde o dinheiro entra e de onde ele sai.</p>
        </div>
        <AccountDialog />
      </header>

      <article className={cn(cardClass, "p-5")}>
        <p className="text-sm font-medium text-slate-600">Saldo total</p>
        <p className={cn("mt-2 text-2xl font-semibold tabular-nums", total < 0 ? "text-rose-700" : "text-emerald-950")}>
          {formatCurrencyBRL(total)}
        </p>
      </article>

      <section className={cardClass}>
        {accounts.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-slate-500">
            Nenhuma conta cadastrada. Crie uma para começar a lançar receitas e despesas.
          </p>
        ) : (
          <ul className="divide-y divide-emerald-50">
            {accounts.map((account) => {
              const balance = Number(account.balance);
              return (
                <li key={account.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/transacoes?account=${account.id}`}
                      className="block truncate text-sm font-medium text-slate-800 hover:text-emerald-800 hover:underline"
                    >
                      {account.name}
                    </Link>
                    <p className="truncate text-xs text-slate-500">
                      {accountTypeLabels[account.type]} · {account.transactionCount}{" "}
                      {account.transactionCount === 1 ? "lançamento" : "lançamentos"}
                    </p>
                  </div>
                  <p className={cn("shrink-0 text-sm font-semibold tabular-nums", balance < 0 ? "text-rose-700" : "text-emerald-950")}>
                    {formatCurrencyBRL(balance)}
                  </p>
                  <div className="flex shrink-0 items-center">
                    <AccountDialog account={account} />
                    <DeleteButton
                      id={account.id}
                      label={account.name}
                      action={deleteAccountAction}
                      confirmMessage={`Excluir a conta "${account.name}"? Só é possível excluir contas sem lançamentos.`}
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
