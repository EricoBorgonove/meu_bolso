"use client";

import { useActionState, useRef, useState } from "react";
import { Pencil, Plus, X } from "lucide-react";
import {
  createTransactionAction,
  updateTransactionAction,
  type TransactionFormState,
} from "@/app/transacoes/actions";
import { cn } from "@/lib/utils";
import type { Category, Transaction } from "@/types/finance";

const fieldClass =
  "w-full rounded-xl border border-emerald-100 bg-white px-3 py-2.5 text-base outline-none ring-emerald-500/30 focus:ring-2 sm:text-sm";

function localToday() {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

interface TransactionDialogProps {
  categories: Category[];
  transaction?: Transaction;
  monthKey?: string;
}

export function TransactionDialog({ categories, transaction, monthKey }: TransactionDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState<{ key: number; date: string } | null>(null);
  const title = transaction ? "Editar lançamento" : "Novo lançamento";

  function open() {
    const today = localToday();
    const date = transaction?.date ?? (monthKey && !today.startsWith(monthKey) ? `${monthKey}-01` : today);
    setOpened((current) => ({ key: (current?.key ?? 0) + 1, date }));
    dialogRef.current?.showModal();
  }

  return (
    <>
      {transaction ? (
        <button
          type="button"
          onClick={open}
          aria-label={`Editar ${transaction.description ?? "lançamento"}`}
          className="rounded-lg p-2 text-slate-500 hover:bg-emerald-50 hover:text-emerald-800"
        >
          <Pencil className="h-4 w-4" aria-hidden />
        </button>
      ) : (
        <button
          type="button"
          onClick={open}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Novo lançamento
        </button>
      )}
      <dialog
        ref={dialogRef}
        aria-label={title}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-emerald-100 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/40"
      >
        <div className="flex items-center justify-between border-b border-emerald-50 px-5 py-4">
          <h2 className="text-lg font-semibold text-emerald-950">{title}</h2>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Fechar"
            className="rounded-lg p-2 text-slate-500 hover:bg-emerald-50"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        {opened ? (
          <TransactionForm
            key={opened.key}
            categories={categories}
            transaction={transaction}
            defaultDate={opened.date}
            onDone={() => dialogRef.current?.close()}
          />
        ) : null}
      </dialog>
    </>
  );
}

interface TransactionFormProps {
  categories: Category[];
  transaction?: Transaction;
  defaultDate: string;
  onDone: () => void;
}

function TransactionForm({ categories, transaction, defaultDate, onDone }: TransactionFormProps) {
  const [type, setType] = useState<Category["type"]>(transaction?.type ?? "expense");
  const [state, formAction, pending] = useActionState<TransactionFormState, FormData>(
    async (previous, formData) => {
      const action = transaction ? updateTransactionAction : createTransactionAction;
      const result = await action(previous, formData);
      if (result && "ok" in result) onDone();
      return result;
    },
    null,
  );
  const options = categories.filter((category) => category.type === type);
  const defaultCategory =
    options.find(({ id }) => id === transaction?.categoryId)?.id ?? options[0]?.id;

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
              type === value
                ? value === "income"
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : "border-rose-600 bg-rose-600 text-white"
                : "border-emerald-100 bg-white text-slate-600 hover:bg-emerald-50",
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
          <label htmlFor="tx-amount" className="text-sm font-medium text-slate-700">
            Valor (R$)
          </label>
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
          <label htmlFor="tx-date" className="text-sm font-medium text-slate-700">
            Data
          </label>
          <input
            id="tx-date"
            name="date"
            type="date"
            required
            defaultValue={defaultDate}
            className={fieldClass}
          />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="tx-category" className="text-sm font-medium text-slate-700">
          Categoria
        </label>
        <select
          key={type}
          id="tx-category"
          name="categoryId"
          required
          defaultValue={defaultCategory}
          className={fieldClass}
        >
          {options.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1">
        <label htmlFor="tx-description" className="text-sm font-medium text-slate-700">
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

      {state && "error" in state ? (
        <p className="text-sm text-red-600" role="alert">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="flex w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {pending ? "Salvando…" : "Salvar"}
      </button>
    </form>
  );
}
