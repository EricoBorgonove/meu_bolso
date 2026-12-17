"use client";

import { useId, useState } from "react";
import { Banknote } from "lucide-react";
import { payDebtAction } from "@/actions/debts";
import { FormDialog } from "@/components/ui/form-dialog";
import { FormError, MoneyField, SubmitButton } from "@/components/ui/form-parts";
import { fieldClass, labelClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import { Money } from "@/components/ui/money";
import { localToday } from "@/lib/format";
import type { Account, Debt } from "@/types/finance";

interface DebtPaymentDialogProps {
  debt: Debt;
  accounts: Account[];
}

export function DebtPaymentDialog(props: DebtPaymentDialogProps) {
  return (
    <FormDialog title={`Pagar ${props.debt.name}`} createLabel="Pagar" icon={Banknote} variant="secondary">
      {(close) => <DebtPaymentForm {...props} onDone={close} />}
    </FormDialog>
  );
}

function DebtPaymentForm({ debt, accounts, onDone }: DebtPaymentDialogProps & { onDone: () => void }) {
  const [state, formAction, pending] = useFormAction(payDebtAction, onDone);
  // Montado só no navegador, ao abrir o diálogo.
  const [today] = useState(localToday);
  const id = useId();

  return (
    <form onSubmit={formAction} className="space-y-4 px-5 py-4">
      <input type="hidden" name="id" value={debt.id} />
      <div className="grid grid-cols-2 gap-3">
        <MoneyField id={`${id}-amount`} name="amount" label="Valor (R$)" />
        <div className="space-y-1">
          <label htmlFor={`${id}-date`} className={labelClass}>Data</label>
          <input id={`${id}-date`} name="date" type="date" required defaultValue={today} className={fieldClass} />
        </div>
      </div>
      <p className="text-xs text-slate-500">Falta pagar <Money value={debt.remaining} />.</p>
      <div className="space-y-1">
        <label htmlFor={`${id}-account`} className={labelClass}>Sai da conta</label>
        <select id={`${id}-account`} name="accountId" defaultValue={accounts[0]?.id ?? ""} className={fieldClass}>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>{account.name}</option>
          ))}
          <option value="">Nenhuma (pago por fora)</option>
        </select>
        <p className="text-xs text-slate-500">
          O pagamento sai do saldo da conta e abate a dívida, mas não conta como despesa.
        </p>
      </div>
      <FormError state={state} />
      <SubmitButton pending={pending} />
    </form>
  );
}
