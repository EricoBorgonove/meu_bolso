import type { Metadata } from "next";
import { deleteDebtAction, deleteDebtPaymentAction } from "@/actions/debts";
import { DebtDialog } from "@/components/debts/debt-dialog";
import { DebtPaymentDialog } from "@/components/debts/debt-payment-dialog";
import { DeleteButton } from "@/components/ui/delete-button";
import { EmptyState, ListRow } from "@/components/ui/list-row";
import { Money } from "@/components/ui/money";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { cardClass } from "@/components/ui/styles";
import { getPrivateData } from "@/lib/api";
import { formatDatePt } from "@/lib/format";
import type { Account, Debt } from "@/types/finance";

export const metadata: Metadata = { title: "Dívidas" };

export default async function DividasPage() {
  const [debts, accounts] = await Promise.all([
    getPrivateData<Debt[]>("/v1/debts"),
    getPrivateData<Account[]>("/v1/accounts"),
  ]);
  const owed = debts.reduce((sum, debt) => sum + Number(debt.remaining), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dívidas"
        description="Empréstimos, financiamentos e acordos. Não entram no saldo total."
        action={<DebtDialog />}
      />
      <StatCard title="Total a pagar" value={owed} tone={owed > 0 ? "expense" : "neutral"} />

      {debts.length === 0 ? (
        <section className={cardClass}>
          <EmptyState>Nenhuma dívida cadastrada.</EmptyState>
        </section>
      ) : (
        debts.map((debt) => {
          const ratio = Math.min(Math.max(Number(debt.paid) / Number(debt.amount), 0), 1);
          const settled = Number(debt.remaining) <= 0;
          return (
            <section key={debt.id} className={cardClass}>
              <div className="space-y-3 border-b border-brand-50 px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold text-navy-950">{debt.name}</h2>
                    <p className="truncate text-xs text-slate-500">
                      {debt.creditor ? `${debt.creditor} · ` : ""}desde {formatDatePt(debt.startDate)}
                    </p>
                  </div>
                  <div className="-mr-2 flex shrink-0 items-center">
                    <DebtDialog debt={debt} />
                    <DeleteButton
                      id={debt.id}
                      label={debt.name}
                      action={deleteDebtAction}
                      confirmMessage={`Excluir a dívida "${debt.name}"? Só é possível excluir dívidas sem pagamentos.`}
                    />
                  </div>
                </div>
                <div
                  className="h-2 w-full overflow-hidden rounded-full bg-brand-100/80"
                  role="progressbar"
                  aria-label={`Quanto já foi pago de ${debt.name}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(ratio * 100)}
                >
                  <div className="h-full rounded-full bg-brand-600" style={{ width: `${ratio * 100}%` }} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-slate-600">
                    {settled ? (
                      <span className="font-semibold text-brand-700">Quitada</span>
                    ) : (
                      <>Falta <span className="font-semibold text-rose-700"><Money value={debt.remaining} /></span></>
                    )}{" "}
                    <span className="text-xs text-slate-500">
                      · pago <Money value={debt.paid} /> de <Money value={debt.amount} />
                    </span>
                  </p>
                  {settled ? null : <DebtPaymentDialog debt={debt} accounts={accounts} />}
                </div>
              </div>
              {debt.payments.length > 0 ? (
                <ul className="divide-y divide-brand-50">
                  {debt.payments.map((payment) => (
                    <ListRow
                      key={payment.id}
                      title={payment.accountName ? `Pago com ${payment.accountName}` : "Pago por fora"}
                      subtitle={formatDatePt(payment.date)}
                      value={<span className="text-slate-700"><Money value={payment.amount} /></span>}
                      actions={
                        <DeleteButton
                          id={payment.id}
                          label={`pagamento de ${formatDatePt(payment.date)}`}
                          action={deleteDebtPaymentAction}
                          extraFields={{ debtId: debt.id }}
                          confirmMessage={payment.accountName
                            ? "Excluir este pagamento? O valor volta para o saldo da conta e para a dívida."
                            : "Excluir este pagamento? O valor volta para a dívida."}
                        />
                      }
                    />
                  ))}
                </ul>
              ) : null}
            </section>
          );
        })
      )}
    </div>
  );
}
