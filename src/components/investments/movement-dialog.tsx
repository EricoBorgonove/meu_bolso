"use client";

import { useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { addMovementAction } from "@/actions/investments";
import { FormDialog } from "@/components/ui/form-dialog";
import { FormError, MoneyField, SubmitButton } from "@/components/ui/form-parts";
import { fieldClass, labelClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import { formatCurrencyBRL, formatQuantity, localToday } from "@/lib/format";
import type { Account, InvestmentAsset, MovementType } from "@/types/finance";

/** Opções por grupo de ativo: com cotação, ganho e perda vêm da variação do preço. */
const options = {
  quoted: [["buy", "Compra"], ["sell", "Venda"], ["income", "Provento (dividendo, JCP, rendimento)"]],
  valued: [["buy", "Aporte"], ["sell", "Resgate"], ["income", "Provento"], ["gain", "Rendimento"], ["loss", "Perda"]],
} as const;

const toNumber = (text: string) => Number(text.includes(",") ? text.replace(/\./g, "").replace(",", ".") : text) || 0;

export function MovementDialog({ asset, accounts }: { asset: InvestmentAsset; accounts: Account[] }) {
  return (
    <FormDialog title={`Movimentar ${asset.name}`} createLabel="Movimentar" icon={ArrowLeftRight} variant="secondary">
      {(close) => <MovementForm asset={asset} accounts={accounts} onDone={close} />}
    </FormDialog>
  );
}

function MovementForm({ asset, accounts, onDone }: { asset: InvestmentAsset; accounts: Account[]; onDone: () => void }) {
  const [state, formAction, pending] = useFormAction(addMovementAction, onDone);
  const [type, setType] = useState<MovementType>("buy");
  const [today] = useState(localToday);
  const [trade, setTrade] = useState({ quantity: "", unitPrice: "", fees: "" });
  const isTrade = asset.quoted && (type === "buy" || type === "sell");
  const movesCash = type === "buy" || type === "sell" || type === "income";
  const gross = Math.round(toNumber(trade.quantity) * toNumber(trade.unitPrice) * 100) / 100;
  const total = type === "buy" ? gross + toNumber(trade.fees) : gross - toNumber(trade.fees);
  const update = (key: keyof typeof trade) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setTrade((current) => ({ ...current, [key]: event.target.value }));

  return (
    <form onSubmit={formAction} className="space-y-4 px-5 py-4">
      <input type="hidden" name="id" value={asset.id} />
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label htmlFor="movement-type" className={labelClass}>Tipo</label>
          <select
            id="movement-type"
            name="type"
            value={type}
            onChange={(event) => setType(event.target.value as MovementType)}
            className={fieldClass}
          >
            {options[asset.quoted ? "quoted" : "valued"].map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="movement-date" className={labelClass}>Data</label>
          <input id="movement-date" name="date" type="date" required defaultValue={today} className={fieldClass} />
        </div>
      </div>

      {isTrade ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="movement-quantity" className={labelClass}>Quantidade</label>
              <input
                id="movement-quantity"
                name="quantity"
                inputMode="decimal"
                required
                placeholder="0"
                value={trade.quantity}
                onChange={update("quantity")}
                className={fieldClass}
              />
              {type === "sell" && asset.quantity ? (
                <p className="text-xs text-slate-500">Você tem {formatQuantity(asset.quantity)}.</p>
              ) : null}
            </div>
            <div className="space-y-1">
              <label htmlFor="movement-price" className={labelClass}>Preço unitário (R$)</label>
              <input
                id="movement-price"
                name="unitPrice"
                inputMode="decimal"
                required
                placeholder="0,00"
                value={trade.unitPrice}
                onChange={update("unitPrice")}
                className={fieldClass}
              />
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="movement-fees" className={labelClass}>Taxas e corretagem (R$, opcional)</label>
            <input
              id="movement-fees"
              name="fees"
              inputMode="decimal"
              placeholder="0,00"
              value={trade.fees}
              onChange={update("fees")}
              className={fieldClass}
            />
          </div>
          <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm text-slate-700">
            Total da {type === "buy" ? "compra" : "venda"}: <strong className="tabular-nums">{formatCurrencyBRL(total)}</strong>
          </p>
        </>
      ) : (
        <MoneyField id="movement-amount" name="amount" label="Valor (R$)" />
      )}

      {movesCash ? (
        <div className="space-y-1">
          <label htmlFor="movement-cash" className={labelClass}>
            {type === "buy" ? "Dinheiro sai da conta" : "Dinheiro entra na conta"}
          </label>
          <select id="movement-cash" name="cashAccountId" defaultValue="" className={fieldClass}>
            <option value="">Não ligar a uma conta</option>
            {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
          </select>
          <p className="text-xs text-slate-500">
            Muda o saldo da conta, mas não conta como receita nem despesa: o dinheiro só trocou de lugar.
          </p>
        </div>
      ) : null}

      <div className="space-y-1">
        <label htmlFor="movement-note" className={labelClass}>Observação (opcional)</label>
        <input id="movement-note" name="note" maxLength={200} className={fieldClass} />
      </div>
      <FormError state={state} />
      <SubmitButton pending={pending} />
    </form>
  );
}
