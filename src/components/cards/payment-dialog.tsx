"use client";

import { useState } from "react";
import { Banknote } from "lucide-react";
import { payInvoiceAction } from "@/actions/cards";
import { FormDialog } from "@/components/ui/form-dialog";
import { FormError, MoneyField, SubmitButton } from "@/components/ui/form-parts";
import { fieldClass, labelClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import { formatMonthLabelPt, localToday, moneyInput } from "@/lib/format";
import type { Account } from "@/types/finance";

interface PaymentDialogProps {
  cardId: string;
  invoiceMonth: string;
  /** Valor sugerido: o que falta pagar da fatura. */
  remaining: string;
  accounts: Account[];
}

export function PaymentDialog(props: PaymentDialogProps) {
  return (
    <FormDialog title={`Pagar fatura de ${formatMonthLabelPt(props.invoiceMonth)}`} createLabel="Pagar fatura" icon={Banknote}>
      {(close) => <PaymentForm {...props} onDone={close} />}
    </FormDialog>
  );
}

function PaymentForm({ cardId, invoiceMonth, remaining, accounts, onDone }: PaymentDialogProps & { onDone: () => void }) {
  const [state, formAction, pending] = useFormAction(payInvoiceAction, onDone);
  // Montado só no navegador, ao abrir o diálogo.
  const [today] = useState(localToday);

  return (
    <form onSubmit={formAction} className="space-y-4 px-5 py-4">
      <input type="hidden" name="id" value={cardId} />
      <input type="hidden" name="invoiceMonth" value={invoiceMonth} />
      <div className="grid grid-cols-2 gap-3">
        <MoneyField id="payment-amount" name="amount" label="Valor (R$)" defaultValue={moneyInput(remaining)} />
        <div className="space-y-1">
          <label htmlFor="payment-date" className={labelClass}>Data</label>
          <input id="payment-date" name="date" type="date" required defaultValue={today} className={fieldClass} />
        </div>
      </div>
      <div className="space-y-1">
        <label htmlFor="payment-account" className={labelClass}>Sai da conta</label>
        <select id="payment-account" name="accountId" required className={fieldClass}>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>{account.name}</option>
          ))}
        </select>
        <p className="text-xs text-slate-500">
          O pagamento sai do saldo da conta, mas não conta como despesa: as compras já contaram.
        </p>
      </div>
      <FormError state={state} />
      <SubmitButton pending={pending} />
    </form>
  );
}
