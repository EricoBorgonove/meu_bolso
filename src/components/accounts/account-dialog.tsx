"use client";

import { createAccountAction, updateAccountAction } from "@/actions/accounts";
import { FormDialog } from "@/components/ui/form-dialog";
import { FormError, SubmitButton } from "@/components/ui/form-parts";
import { fieldClass, labelClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import { accountTypeLabels, type Account, type AccountType } from "@/types/finance";

export function AccountDialog({ account }: { account?: Account }) {
  return (
    <FormDialog
      title={account ? "Editar conta" : "Nova conta"}
      createLabel={account ? undefined : "Nova conta"}
      editLabel={`Editar ${account?.name ?? "conta"}`}
    >
      {(close) => <AccountForm account={account} onDone={close} />}
    </FormDialog>
  );
}

function AccountForm({ account, onDone }: { account?: Account; onDone: () => void }) {
  const [state, formAction, pending] = useFormAction(
    account ? updateAccountAction : createAccountAction,
    onDone,
  );

  return (
    <form onSubmit={formAction} className="space-y-4 px-5 py-4">
      {account ? <input type="hidden" name="id" value={account.id} /> : null}
      <div className="space-y-1">
        <label htmlFor="account-name" className={labelClass}>Nome</label>
        <input
          id="account-name"
          name="name"
          required
          maxLength={60}
          placeholder="Ex.: Nubank, Itaú, Dinheiro"
          defaultValue={account?.name}
          className={fieldClass}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="account-type" className={labelClass}>Tipo</label>
        <select id="account-type" name="type" defaultValue={account?.type ?? "checking"} className={fieldClass}>
          {(Object.entries(accountTypeLabels) as [AccountType, string][]).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <label htmlFor="account-balance" className={labelClass}>Saldo inicial (R$)</label>
        <input
          id="account-balance"
          name="initialBalance"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          pattern="\s*-?\d{1,3}(\.?\d{3})*([,.]\d{1,2})?\s*"
          title="Use até duas casas decimais, por exemplo 1.234,56 ou -50,00"
          defaultValue={account ? account.initialBalance.replace(".", ",") : ""}
          className={fieldClass}
        />
        <p className="text-xs text-slate-500">
          Quanto havia na conta antes do primeiro lançamento. Pode ser negativo.
        </p>
      </div>
      <div className="space-y-1">
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            name="includeInTotal"
            defaultChecked={account?.includeInTotal ?? true}
            className="h-4 w-4 accent-brand-600"
          />
          Somar no saldo total
        </label>
        <p className="text-xs text-slate-500">
          Desmarque para guardar à parte um dinheiro que não é seu para gastar, como uma reserva de outra pessoa.
          A conta continua com saldo próprio; o que for transferido para ela sai do saldo total.
        </p>
      </div>
      <FormError state={state} />
      <SubmitButton pending={pending} />
    </form>
  );
}
