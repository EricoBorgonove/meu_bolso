"use client";

import { createCardAction, updateCardAction } from "@/actions/cards";
import { FormDialog } from "@/components/ui/form-dialog";
import { FormError, MoneyField, SubmitButton } from "@/components/ui/form-parts";
import { fieldClass, labelClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import { moneyInput } from "@/lib/format";
import type { CreditCard } from "@/types/finance";

export function CardDialog({ card }: { card?: CreditCard }) {
  return (
    <FormDialog
      title={card ? "Editar cartão" : "Novo cartão"}
      createLabel={card ? undefined : "Novo cartão"}
      editLabel={`Editar ${card?.name ?? "cartão"}`}
    >
      {(close) => <CardForm card={card} onDone={close} />}
    </FormDialog>
  );
}

function DayField({ id, name, label, defaultValue }: {
  id: string; name: string; label: string; defaultValue?: number;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className={labelClass}>{label}</label>
      <input
        id={id}
        name={name}
        type="number"
        inputMode="numeric"
        min={1}
        max={31}
        required
        defaultValue={defaultValue}
        className={fieldClass}
      />
    </div>
  );
}

function CardForm({ card, onDone }: { card?: CreditCard; onDone: () => void }) {
  const [state, formAction, pending] = useFormAction(card ? updateCardAction : createCardAction, onDone);

  return (
    <form onSubmit={formAction} className="space-y-4 px-5 py-4">
      {card ? <input type="hidden" name="id" value={card.id} /> : null}
      <div className="space-y-1">
        <label htmlFor="card-name" className={labelClass}>Nome</label>
        <input
          id="card-name"
          name="name"
          required
          maxLength={60}
          placeholder="Ex.: Nubank, Itaú Visa"
          defaultValue={card?.name}
          className={fieldClass}
        />
      </div>
      <MoneyField id="card-limit" name="limit" label="Limite (R$)" defaultValue={card && moneyInput(card.limit)} />
      <div className="grid grid-cols-2 gap-3">
        <DayField id="card-closing" name="closingDay" label="Dia do fechamento" defaultValue={card?.closingDay} />
        <DayField id="card-due" name="dueDay" label="Dia do vencimento" defaultValue={card?.dueDay} />
      </div>
      <p className="text-xs text-slate-500">
        Compras até o dia do fechamento entram na fatura que vence logo depois; as seguintes, na próxima.
        {card ? " Mudar os dias vale para as compras novas." : ""}
      </p>
      <FormError state={state} />
      <SubmitButton pending={pending} />
    </form>
  );
}
