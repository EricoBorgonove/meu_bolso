"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { updatePriceAction, updateValueAction } from "@/actions/investments";
import { FormDialog } from "@/components/ui/form-dialog";
import { FormError, MoneyField, SubmitButton } from "@/components/ui/form-parts";
import { fieldClass, labelClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import { decimalInput, localToday, moneyInput } from "@/lib/format";
import type { InvestmentAsset } from "@/types/finance";

/** Ativo com cotação: informa o preço atual. Ativo por valor: informa o valor atual. */
export function PriceDialog({ asset }: { asset: InvestmentAsset }) {
  return (
    <FormDialog
      title={asset.quoted ? `Cotação de ${asset.name}` : `Valor atual de ${asset.name}`}
      createLabel={asset.quoted ? "Cotação" : "Atualizar valor"}
      icon={RefreshCw}
      variant="secondary"
    >
      {(close) => (asset.quoted ? <PriceForm asset={asset} onDone={close} /> : <ValueForm asset={asset} onDone={close} />)}
    </FormDialog>
  );
}

function PriceForm({ asset, onDone }: { asset: InvestmentAsset; onDone: () => void }) {
  const [state, formAction, pending] = useFormAction(updatePriceAction, onDone);
  return (
    <form onSubmit={formAction} className="space-y-4 px-5 py-4">
      <input type="hidden" name="id" value={asset.id} />
      <div className="space-y-1">
        <label htmlFor="asset-new-price" className={labelClass}>Cotação atual (R$)</label>
        <input
          id="asset-new-price"
          name="price"
          inputMode="decimal"
          required
          defaultValue={asset.price ? decimalInput(asset.price) : ""}
          className={fieldClass}
        />
        <p className="text-xs text-slate-500">
          Consulte o preço no app da corretora ou num site de cotações. O valor do ativo passa a ser a quantidade × esta cotação.
        </p>
      </div>
      <FormError state={state} />
      <SubmitButton pending={pending} />
    </form>
  );
}

function ValueForm({ asset, onDone }: { asset: InvestmentAsset; onDone: () => void }) {
  const [state, formAction, pending] = useFormAction(updateValueAction, onDone);
  const [today] = useState(localToday);
  return (
    <form onSubmit={formAction} className="space-y-4 px-5 py-4">
      <input type="hidden" name="id" value={asset.id} />
      <div className="grid grid-cols-2 gap-3">
        <MoneyField id="asset-new-value" name="value" label="Valor atual (R$)" defaultValue={moneyInput(asset.value)} />
        <div className="space-y-1">
          <label htmlFor="asset-value-date" className={labelClass}>Data</label>
          <input id="asset-value-date" name="date" type="date" required defaultValue={today} className={fieldClass} />
        </div>
      </div>
      <p className="text-xs text-slate-500">
        Use o saldo bruto que aparece no extrato. A diferença para o valor anterior é registrada como rendimento ou perda.
      </p>
      <FormError state={state} />
      <SubmitButton pending={pending} />
    </form>
  );
}
