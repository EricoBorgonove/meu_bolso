"use client";

import { useState } from "react";
import Link from "next/link";
import {
  createTransactionAction,
  updateTransactionAction,
} from "@/actions/transactions";
import { FormDialog } from "@/components/ui/form-dialog";
import { FormError, MoneyField, SubmitButton } from "@/components/ui/form-parts";
import { fieldClass, labelClass, primaryButtonClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import { localToday, moneyInput } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Account, Category, CreditCard, Transaction } from "@/types/finance";

interface TransactionDialogProps {
  accounts: Account[];
  cards: CreditCard[];
  categories: Category[];
  transaction?: Transaction;
  /** Mês exibido na tela; a data padrão de um novo lançamento cai nele. */
  monthKey?: string;
  /** Origem pré-selecionada em um novo lançamento: "account:<id>" ou "card:<id>". */
  source?: string;
  /** Texto do botão de criação. */
  createLabel?: string;
}

export function TransactionDialog({ transaction, createLabel = "Novo lançamento", ...props }: TransactionDialogProps) {
  if (!transaction && props.accounts.length === 0 && props.cards.length === 0) {
    return (
      <Link href="/contas" className={primaryButtonClass}>
        Crie uma conta para lançar
      </Link>
    );
  }
  return (
    <FormDialog
      title={transaction ? "Editar lançamento" : createLabel}
      createLabel={transaction ? undefined : createLabel}
      editLabel={`Editar ${transaction?.description ?? "lançamento"}`}
    >
      {(close) => <TransactionForm transaction={transaction} onDone={close} {...props} />}
    </FormDialog>
  );
}

function TransactionForm({
  accounts, cards, categories, transaction, monthKey, source, onDone,
}: Omit<TransactionDialogProps, "createLabel"> & { onDone: () => void }) {
  const initialSource = transaction
    ? transaction.cardId ? `card:${transaction.cardId}` : `account:${transaction.accountId}`
    : source ?? (accounts[0] ? `account:${accounts[0].id}` : `card:${cards[0]?.id}`);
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
  // Cartão de crédito só recebe despesas; numa receita, a origem volta para a primeira conta.
  const usableCards = type === "expense" ? cards : [];
  const defaultSource = type === "income" && initialSource.startsWith("card:")
    ? `account:${accounts[0]?.id}`
    : initialSource;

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
        <MoneyField
          id="tx-amount"
          name="amount"
          label="Valor (R$)"
          defaultValue={transaction && moneyInput(transaction.amount)}
        />
        <div className="space-y-1">
          <label htmlFor="tx-date" className={labelClass}>Data</label>
          <input id="tx-date" name="date" type="date" required defaultValue={defaultDate} className={fieldClass} />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="tx-source" className={labelClass}>
          {type === "income" ? "Entra na conta" : "Pago com"}
        </label>
        <select key={type} id="tx-source" name="source" required defaultValue={defaultSource} className={fieldClass}>
          <optgroup label="Contas">
            {accounts.map((account) => (
              <option key={account.id} value={`account:${account.id}`}>{account.name}</option>
            ))}
          </optgroup>
          {usableCards.length > 0 ? (
            <optgroup label="Cartões de crédito">
              {usableCards.map((card) => (
                <option key={card.id} value={`card:${card.id}`}>{card.name}</option>
              ))}
            </optgroup>
          ) : null}
        </select>
        {type === "expense" && cards.length > 0 ? (
          <p className="text-xs text-slate-500">
            No cartão, a compra entra na fatura e só sai da conta quando a fatura for paga.
          </p>
        ) : null}
      </div>

      {!transaction && type === "expense" ? (
        <div className="space-y-1">
          <label htmlFor="tx-installments" className={labelClass}>Parcelas</label>
          <input
            id="tx-installments"
            name="installments"
            type="number"
            inputMode="numeric"
            min={1}
            max={72}
            defaultValue={1}
            required
            className={fieldClass}
          />
          <p className="text-xs text-slate-500">
            Em mais de uma parcela, informe o valor total: ele é dividido em lançamentos mensais
            {cards.length > 0 ? " e, no cartão, um em cada fatura" : ""}.
          </p>
        </div>
      ) : null}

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
