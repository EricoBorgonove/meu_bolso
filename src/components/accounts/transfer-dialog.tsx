"use client";

import { useId, useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { createTransferAction, updateTransferAction } from "@/actions/transfers";
import { FormDialog } from "@/components/ui/form-dialog";
import { FormError, MoneyField, SubmitButton } from "@/components/ui/form-parts";
import { fieldClass, labelClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import { localToday, moneyInput } from "@/lib/format";
import type { Account, Transfer } from "@/types/finance";

interface TransferDialogProps {
  accounts: Account[];
  transfer?: Transfer;
}

export function TransferDialog({ accounts, transfer }: TransferDialogProps) {
  return (
    <FormDialog
      title={transfer ? "Editar transferência" : "Transferir entre contas"}
      createLabel={transfer ? undefined : "Transferir"}
      editLabel="Editar transferência"
      icon={ArrowLeftRight}
      variant="secondary"
    >
      {(close) => <TransferForm accounts={accounts} transfer={transfer} onDone={close} />}
    </FormDialog>
  );
}

function TransferForm({ accounts, transfer, onDone }: TransferDialogProps & { onDone: () => void }) {
  const [state, formAction, pending] = useFormAction(transfer ? updateTransferAction : createTransferAction, onDone);
  // Montado só no navegador, ao abrir o diálogo.
  const [today] = useState(localToday);
  // Ids únicos: o diálogo de criar e os de editar podem estar montados ao mesmo tempo.
  const id = useId();

  return (
    <form onSubmit={formAction} className="space-y-4 px-5 py-4">
      {transfer ? <input type="hidden" name="id" value={transfer.id} /> : null}
      <div className="space-y-1">
        <label htmlFor={`${id}-from`} className={labelClass}>Sai da conta</label>
        <select
          id={`${id}-from`}
          name="fromAccountId"
          required
          defaultValue={transfer?.fromAccountId ?? accounts[0]?.id}
          className={fieldClass}
        >
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>{account.name}</option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <label htmlFor={`${id}-to`} className={labelClass}>Entra na conta</label>
        <select
          id={`${id}-to`}
          name="toAccountId"
          required
          defaultValue={transfer?.toAccountId ?? accounts[1]?.id}
          className={fieldClass}
        >
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>{account.name}</option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <MoneyField
          id={`${id}-amount`}
          name="amount"
          label="Valor (R$)"
          defaultValue={transfer ? moneyInput(transfer.amount) : undefined}
        />
        <div className="space-y-1">
          <label htmlFor={`${id}-date`} className={labelClass}>Data</label>
          <input
            id={`${id}-date`}
            name="date"
            type="date"
            required
            defaultValue={transfer?.date ?? today}
            className={fieldClass}
          />
        </div>
      </div>
      <div className="space-y-1">
        <label htmlFor={`${id}-description`} className={labelClass}>Descrição (opcional)</label>
        <input
          id={`${id}-description`}
          name="description"
          maxLength={120}
          placeholder="Ex.: reserva de emergência"
          defaultValue={transfer?.description ?? ""}
          className={fieldClass}
        />
      </div>
      <p className="text-xs text-slate-500">
        Sai de uma conta e entra na outra. Não conta como receita nem despesa, e o saldo total só muda se uma das contas estiver fora do total.
      </p>
      <FormError state={state} />
      <SubmitButton pending={pending} />
    </form>
  );
}
