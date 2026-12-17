"use client";

import { useId, useState } from "react";
import { createDebtAction, updateDebtAction } from "@/actions/debts";
import { FormDialog } from "@/components/ui/form-dialog";
import { FormError, MoneyField, SubmitButton } from "@/components/ui/form-parts";
import { fieldClass, labelClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import { localToday, moneyInput } from "@/lib/format";
import type { Debt } from "@/types/finance";

export function DebtDialog({ debt }: { debt?: Debt }) {
  return (
    <FormDialog
      title={debt ? "Editar dívida" : "Nova dívida"}
      createLabel={debt ? undefined : "Nova dívida"}
      editLabel={`Editar ${debt?.name ?? "dívida"}`}
    >
      {(close) => <DebtForm debt={debt} onDone={close} />}
    </FormDialog>
  );
}

function DebtForm({ debt, onDone }: { debt?: Debt; onDone: () => void }) {
  const [state, formAction, pending] = useFormAction(debt ? updateDebtAction : createDebtAction, onDone);
  // Montado só no navegador, ao abrir o diálogo.
  const [today] = useState(localToday);
  // Ids únicos: o diálogo de criar e os de editar podem estar montados ao mesmo tempo.
  const id = useId();

  return (
    <form onSubmit={formAction} className="space-y-4 px-5 py-4">
      {debt ? <input type="hidden" name="id" value={debt.id} /> : null}
      <div className="space-y-1">
        <label htmlFor={`${id}-name`} className={labelClass}>Nome</label>
        <input
          id={`${id}-name`}
          name="name"
          required
          maxLength={60}
          placeholder="Ex.: Empréstimo, financiamento do carro"
          defaultValue={debt?.name}
          className={fieldClass}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor={`${id}-creditor`} className={labelClass}>Credor (opcional)</label>
        <input
          id={`${id}-creditor`}
          name="creditor"
          maxLength={60}
          placeholder="Ex.: banco, pessoa ou loja"
          defaultValue={debt?.creditor ?? ""}
          className={fieldClass}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <MoneyField
          id={`${id}-amount`}
          name="amount"
          label="Valor total (R$)"
          defaultValue={debt ? moneyInput(debt.amount) : undefined}
        />
        <div className="space-y-1">
          <label htmlFor={`${id}-start`} className={labelClass}>Início</label>
          <input
            id={`${id}-start`}
            name="startDate"
            type="date"
            required
            defaultValue={debt?.startDate ?? today}
            className={fieldClass}
          />
        </div>
      </div>
      <p className="text-xs text-slate-500">
        O valor total é quanto você deve, com juros se já souber. Se a dívida crescer, edite o valor.
        Dívidas não entram no saldo total.
      </p>
      <FormError state={state} />
      <SubmitButton pending={pending} />
    </form>
  );
}
