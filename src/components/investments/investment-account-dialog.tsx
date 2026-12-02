"use client";

import { createInvestmentAccountAction, updateInvestmentAccountAction } from "@/actions/investments";
import { FormDialog } from "@/components/ui/form-dialog";
import { FormError, SubmitButton } from "@/components/ui/form-parts";
import { fieldClass, labelClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import type { InvestmentAccount } from "@/types/finance";

export function InvestmentAccountDialog({ account }: { account?: InvestmentAccount }) {
  return (
    <FormDialog
      title={account ? "Editar conta de investimento" : "Nova conta de investimento"}
      createLabel={account ? undefined : "Nova conta"}
      editLabel={`Editar ${account?.name ?? "conta"}`}
    >
      {(close) => <AccountForm account={account} onDone={close} />}
    </FormDialog>
  );
}

function AccountForm({ account, onDone }: { account?: InvestmentAccount; onDone: () => void }) {
  const [state, formAction, pending] = useFormAction(
    account ? updateInvestmentAccountAction : createInvestmentAccountAction,
    onDone,
  );
  return (
    <form onSubmit={formAction} className="space-y-4 px-5 py-4">
      {account ? <input type="hidden" name="id" value={account.id} /> : null}
      <div className="space-y-1">
        <label htmlFor="investment-name" className={labelClass}>Nome</label>
        <input
          id="investment-name"
          name="name"
          required
          maxLength={60}
          placeholder="Ex.: Ações na XP, Tesouro Direto"
          defaultValue={account?.name}
          className={fieldClass}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="investment-institution" className={labelClass}>Corretora ou banco (opcional)</label>
        <input
          id="investment-institution"
          name="institution"
          maxLength={60}
          placeholder="Ex.: XP, Rico, Nubank"
          defaultValue={account?.institution ?? ""}
          className={fieldClass}
        />
      </div>
      <FormError state={state} />
      <SubmitButton pending={pending} />
    </form>
  );
}
