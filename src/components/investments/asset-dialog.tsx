"use client";

import { useState } from "react";
import { createAssetAction, updateAssetAction } from "@/actions/investments";
import { FormDialog } from "@/components/ui/form-dialog";
import { FormError, SubmitButton } from "@/components/ui/form-parts";
import { fieldClass, labelClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import { assetKindLabels, quotedAssetKinds, type AssetKind, type InvestmentAsset } from "@/types/finance";

const valuedKinds = (Object.keys(assetKindLabels) as AssetKind[]).filter((kind) => !quotedAssetKinds.includes(kind));

export function KindSelect({ id, value, onChange, lockedGroup }: {
  id: string;
  value: AssetKind;
  onChange: (kind: AssetKind) => void;
  /** Ativo com movimentações: só pode mudar dentro do mesmo grupo. */
  lockedGroup?: "quoted" | "valued";
}) {
  return (
    <select id={id} name="kind" value={value} onChange={(event) => onChange(event.target.value as AssetKind)} className={fieldClass}>
      {lockedGroup === "valued" ? null : (
        <optgroup label="Com cotação (quantidade × preço)">
          {quotedAssetKinds.map((kind) => <option key={kind} value={kind}>{assetKindLabels[kind]}</option>)}
        </optgroup>
      )}
      {lockedGroup === "quoted" ? null : (
        <optgroup label="Por valor">
          {valuedKinds.map((kind) => <option key={kind} value={kind}>{assetKindLabels[kind]}</option>)}
        </optgroup>
      )}
    </select>
  );
}

export function AssetDialog({ accountId, asset }: { accountId: string; asset?: InvestmentAsset }) {
  return (
    <FormDialog
      title={asset ? `Editar ${asset.name}` : "Novo ativo"}
      createLabel={asset ? undefined : "Novo ativo"}
      editLabel={`Editar ${asset?.name ?? "ativo"}`}
    >
      {(close) => <AssetForm accountId={accountId} asset={asset} onDone={close} />}
    </FormDialog>
  );
}

function AssetForm({ accountId, asset, onDone }: { accountId: string; asset?: InvestmentAsset; onDone: () => void }) {
  const [state, formAction, pending] = useFormAction(asset ? updateAssetAction : createAssetAction, onDone);
  const [kind, setKind] = useState<AssetKind>(asset?.kind ?? "stock");
  const quoted = quotedAssetKinds.includes(kind);

  return (
    <form onSubmit={formAction} className="space-y-4 px-5 py-4">
      {asset ? <input type="hidden" name="id" value={asset.id} /> : <input type="hidden" name="accountId" value={accountId} />}
      <div className="space-y-1">
        <label htmlFor="asset-kind" className={labelClass}>Tipo</label>
        <KindSelect
          id="asset-kind"
          value={kind}
          onChange={setKind}
          lockedGroup={asset?.movementCount ? (asset.quoted ? "quoted" : "valued") : undefined}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="asset-name" className={labelClass}>{quoted ? "Código" : "Nome"}</label>
        <input
          id="asset-name"
          name="name"
          required
          maxLength={60}
          autoCapitalize={quoted ? "characters" : "sentences"}
          placeholder={quoted ? "Ex.: PETR4, MXRF11, BTC" : "Ex.: CDB Banco X 2028, Tesouro Selic"}
          defaultValue={asset?.name}
          className={fieldClass}
        />
      </div>
      {!asset && quoted ? (
        <div className="space-y-1">
          <label htmlFor="asset-price" className={labelClass}>Cotação atual (opcional)</label>
          <input id="asset-price" name="price" inputMode="decimal" placeholder="0,00" className={fieldClass} />
          <p className="text-xs text-slate-500">Se ficar vazio, a cotação acompanha o preço das suas compras e vendas.</p>
        </div>
      ) : null}
      {!asset ? (
        <p className="text-xs text-slate-500">
          {quoted
            ? "Depois, registre as compras com quantidade e preço. O valor do ativo é a quantidade × a cotação."
            : "Depois, registre os aportes. Atualize o valor de vez em quando para acompanhar o rendimento."}
        </p>
      ) : null}
      <FormError state={state} />
      <SubmitButton pending={pending} />
    </form>
  );
}
