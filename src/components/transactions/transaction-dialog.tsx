"use client";

import { useState } from "react";
import Link from "next/link";
import {
  createTransactionAction,
  updateTransactionAction,
} from "@/app/transacoes/actions";
import { FormDialog } from "@/components/ui/form-dialog";
import { FormError, SubmitButton } from "@/components/ui/form-parts";
import { fieldClass, labelClass, primaryButtonClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import { cn } from "@/lib/utils";
import type { Account, Category, Transaction } from "@/types/finance";

interface TransactionDialogProps {
  accounts: Account[];
  categories: Category[];
  transaction?: Transaction;
  /** Mês exibido na tela; a data padrão de um novo lançamento cai nele. */
  monthKey?: string;
  /** Conta pré-selecionada em um novo lançamento. */
  accountId?: string;
}

export function TransactionDialog({ accounts, transaction, ...props }: TransactionDialogProps) {
  if (!transaction && accounts.length === 0) {
    return (
      <Link href="/contas" className={primaryButtonClass}>
        Crie uma conta para lançar
      </Link>
    );
  }
  return (
    <FormDialog
      title={transaction ? "Editar lançamento" : "Novo lançamento"}
      createLabel={transaction ? undefined : "Novo lançamento"}
      editLabel={`Editar ${transaction?.description ?? "lançamento"}`}
    >
      {(close) => (
        <TransactionForm accounts={accounts} transaction={transaction} onDone={close} {...props} />
      )}
    </FormDialog>
  );
}

function localToday() {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function TransactionForm({
  accounts, categories, transaction, monthKey, accountId, onDone,
}: TransactionDialogProps & { onDone: () => void }) {
  const [type, setType] = useState<Category["type"]>(transaction?.type ?? "expense");
  // O formulário só é montado no navegador, ao abrir o diálogo; a data local é segura aqui.
  const [defaultDate] = useState(() => {
    if (transaction) return transaction.date;
    const today = localToday();
    return monthKey && !today.startsWith(monthKey) ? `${monthKey}-01` : today;
  });
  const [state, formAction, pending] = useFormAction(
    transaction ? updateTransactionAction : createTransactionAction,
    onDone,
  );
  const options = categories.filter((category) => category.type === type);
  const defaultCategory = options.find(({ id }) => id === transaction?.categoryId)?.id ?? options[0]?.id;
  const defaultAccount = transaction?.accountId ?? accountId ?? accounts[0]?.id;

  return (
    <form action={formAction} className="space-y-4 px-5 py-4">
      {transaction ? <input type="hidden" name="id" value={transaction.id} /> : null}
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="sr-only">Tipo</legend>
        {(["expense", "income"] as const).map((value) => (
          <label
            key={value}
            className={cn(
              "cursor-pointer rounded-xl border px-3 py-2.5 text-center text-sm font-semibold transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-500/30",
              type !== value
                ? "border-emerald-100 bg-white text-slate-600 hover:bg-emerald-50"
                : value === "income"
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : "border-rose-600 bg-rose-600 text-white",
            )}
          >
            <input
              type="radio"
              name="type"
              value={value}
              checked={type === value}
              onChange={() => setType(value)}
              className="sr-only"
            />
            {value === "income" ? "Receita" : "Despesa"}
          </label>
        ))}
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label htmlFor="tx-amount" className={labelClass}>Valor (R$)</label>
          <input
            id="tx-amount"
            name="amount"
            inputMode="decimal"
            autoComplete="off"
            required
            placeholder="0,00"
            pattern="\s*\d{1,3}(\.?\d{3})*([,.]\d{1,2})?\s*"
            title="Use até duas casas decimais, por exemplo 1.234,56"
            defaultValue={transaction?.amount.replace(".", ",")}
            className={fieldClass}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="tx-date" className={labelClass}>Data</label>
          <input id="tx-date" name="date" type="date" required defaultValue={defaultDate} className={fieldClass} />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="tx-account" className={labelClass}>
          {type === "income" ? "Entra na conta" : "Sai da conta"}
        </label>
        <select id="tx-account" name="accountId" required defaultValue={defaultAccount} className={fieldClass}>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>{account.name}</option>
          ))}
        </select>
      </div>

      <div className="space-y-1">
        <label htmlFor="tx-category" className={labelClass}>Categoria</label>
        <select
          key={type}
          id="tx-category"
          name="categoryId"
          required
          defaultValue={defaultCategory}
          className={fieldClass}
        >
          {options.map((category) => (
            <option key={category.id} value={category.id}>{category.name}</option>
          ))}
        </select>
      </div>

      <div className="space-y-1">
        <label htmlFor="tx-description" className={labelClass}>
          Descrição <span className="font-normal text-slate-500">(opcional)</span>
        </label>
        <input
          id="tx-description"
          name="description"
          maxLength={200}
          defaultValue={transaction?.description ?? ""}
          className={fieldClass}
        />
      </div>

      <FormError state={state} />
      <SubmitButton pending={pending} />
    </form>
  );
}
