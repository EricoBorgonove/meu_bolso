"use client";

import { useState } from "react";
import Link from "next/link";
import { updateRecurrenceAction } from "@/actions/recurrences";
import {
  createTransactionAction,
  updateTransactionAction,
} from "@/actions/transactions";
import { FormDialog } from "@/components/ui/form-dialog";
import { FormError, MoneyField, SubmitButton } from "@/components/ui/form-parts";
import { fieldClass, labelClass, primaryButtonClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import { formatDatePt, localToday, moneyInput } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  frequencyLabels, type Account, type Category, type CreditCard, type Frequency, type Recurrence, type Transaction,
} from "@/types/finance";

interface TransactionDialogProps {
  accounts: Account[];
  cards: CreditCard[];
  categories: Category[];
  transaction?: Transaction;
  /** Edita uma recorrência em vez de um lançamento: as mudanças valem para as próximas datas. */
  recurrence?: Recurrence;
  /** Mês exibido na tela; a data padrão de um novo lançamento cai nele. */
  monthKey?: string;
  /** Origem pré-selecionada em um novo lançamento: "account:<id>" ou "card:<id>". */
  source?: string;
  /** Texto do botão de criação. */
  createLabel?: string;
  /** Repetição pré-selecionada num lançamento novo. */
  defaultRepeat?: Frequency;
  /** Marca o lançamento novo como Pix. */
  defaultPix?: boolean;
}

export function TransactionDialog({ createLabel = "Novo lançamento", ...props }: TransactionDialogProps) {
  const editing = props.transaction ?? props.recurrence;
  if (!editing && props.accounts.length === 0 && props.cards.length === 0) {
    return (
      <Link href="/contas" className={primaryButtonClass}>
        Crie uma conta para lançar
      </Link>
    );
  }
  return (
    <FormDialog
      title={props.recurrence ? "Editar recorrência" : props.transaction ? "Editar lançamento" : createLabel}
      createLabel={editing ? undefined : createLabel}
      editLabel={`Editar ${editing?.description ?? (props.recurrence ? "recorrência" : "lançamento")}`}
    >
      {(close) => <TransactionForm onDone={close} {...props} />}
    </FormDialog>
  );
}

function TransactionForm({
  accounts, cards, categories, transaction, recurrence, monthKey, source, defaultRepeat, defaultPix, onDone,
}: Omit<TransactionDialogProps, "createLabel"> & { onDone: () => void }) {
  const editing = transaction ?? recurrence;
  const initialSource = editing
    ? editing.cardId ? `card:${editing.cardId}` : `account:${editing.accountId}`
    : source ?? (accounts[0] ? `account:${accounts[0].id}` : `card:${cards[0]?.id}`);
  const [type, setType] = useState<Category["type"]>(editing?.type ?? "expense");
  const [repeat, setRepeat] = useState<Frequency | "none">(defaultRepeat ?? "none");
  const [sourceValue, setSourceValue] = useState(initialSource);
  const [pix, setPix] = useState(editing ? editing.method === "pix" : Boolean(defaultPix));
  // O formulário só é montado no navegador, ao abrir o diálogo; a data local é segura aqui.
  const [defaultDate] = useState(() => {
    if (transaction) return transaction.date;
    const today = localToday();
    return monthKey && !today.startsWith(monthKey) ? `${monthKey}-01` : today;
  });
  const [state, formAction, pending] = useFormAction(
    recurrence ? updateRecurrenceAction : transaction ? updateTransactionAction : createTransactionAction,
    onDone,
  );
  const options = categories.filter((category) => category.type === type);
  const defaultCategory = options.find(({ id }) => id === editing?.categoryId)?.id ?? options[0]?.id;
  // Cartão de crédito só recebe despesas; numa receita, a origem volta para a primeira conta.
  const usableCards = type === "expense" ? cards : [];
  const selectedSource = type === "income" && sourceValue.startsWith("card:")
    ? `account:${accounts[0]?.id}`
    : sourceValue;
  // Pix só vale em conta. Numa recorrência Pix, o tipo e o favorecido aparecem no formulário.
  const pixAllowed = selectedSource.startsWith("account:");
  const pixRecurring = pix && pixAllowed && (recurrence ? recurrence.method === "pix" : !transaction && repeat !== "none");

  return (
    <form onSubmit={formAction} className="space-y-4 px-5 py-4">
      {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
      {recurrence ? (
        <p className="rounded-xl bg-emerald-50/70 px-3 py-2 text-sm text-slate-600">
          {recurrence.type === "income" ? "Receita" : "Despesa"} · {frequencyLabels[recurrence.frequency].toLowerCase()}
          {" "}desde {formatDatePt(recurrence.startDate)}. As mudanças valem para as próximas datas.
        </p>
      ) : (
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
      )}

      <div className="grid grid-cols-2 gap-3">
        <MoneyField
          id="tx-amount"
          name="amount"
          label="Valor (R$)"
          defaultValue={editing && moneyInput(editing.amount)}
        />
        {recurrence ? (
          <div className="space-y-1">
            <label htmlFor="tx-end" className={labelClass}>Até <span className="font-normal text-slate-500">(opcional)</span></label>
            <input id="tx-end" name="endDate" type="date" defaultValue={recurrence.endDate ?? ""} className={fieldClass} />
          </div>
        ) : (
          <div className="space-y-1">
            <label htmlFor="tx-date" className={labelClass}>{repeat === "none" ? "Data" : "Começa em"}</label>
            <input id="tx-date" name="date" type="date" required defaultValue={defaultDate} className={fieldClass} />
          </div>
        )}
      </div>

      {editing ? null : (
        <div className="grid grid-cols-2 gap-3">
          <div className={cn("space-y-1", repeat === "none" && "col-span-2")}>
            <label htmlFor="tx-repeat" className={labelClass}>Repetir</label>
            <select
              id="tx-repeat"
              name="repeat"
              value={repeat}
              onChange={(event) => setRepeat(event.target.value as Frequency | "none")}
              className={fieldClass}
            >
              <option value="none">Não repetir</option>
              {(Object.entries(frequencyLabels) as [Frequency, string][]).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          {repeat === "none" ? null : (
            <div className="space-y-1">
              <label htmlFor="tx-end" className={labelClass}>Até <span className="font-normal text-slate-500">(opcional)</span></label>
              <input id="tx-end" name="endDate" type="date" className={fieldClass} />
            </div>
          )}
          {repeat === "none" ? null : (
            <p className="col-span-2 text-xs text-slate-500">
              Cada data vira um lançamento quando chega. Sem data final, repete até você encerrar.
            </p>
          )}
        </div>
      )}

      <div className="space-y-1">
        <label htmlFor="tx-source" className={labelClass}>
          {type === "income" ? "Entra na conta" : "Pago com"}
        </label>
        <select
          id="tx-source"
          name="source"
          required
          value={selectedSource}
          onChange={(event) => setSourceValue(event.target.value)}
          className={fieldClass}
        >
          <optgroup label="Contas">
            {accounts.map((account) => (
              <option key={account.id} value={`account:${account.id}`}>{account.name}</option>
            ))}
          </optgroup>
          {usableCards.length > 0 && recurrence?.method !== "pix" ? (
            <optgroup label="Cartões de crédito">
              {usableCards.map((card) => (
                <option key={card.id} value={`card:${card.id}`}>{card.name}</option>
              ))}
            </optgroup>
          ) : null}
        </select>
        {type === "expense" && cards.length > 0 && !pixAllowed ? (
          <p className="text-xs text-slate-500">
            No cartão, a compra entra na fatura e só sai da conta quando a fatura for paga.
          </p>
        ) : null}
      </div>

      {pixAllowed && !recurrence ? (
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            name="method"
            value="pix"
            checked={pix}
            onChange={(event) => setPix(event.target.checked)}
            className="h-4 w-4 accent-emerald-600"
          />
          {type === "income" ? "Recebido via Pix" : "Pago via Pix"}
        </label>
      ) : null}

      {pixRecurring ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="tx-pix-recipient" className={labelClass}>
              {type === "income" ? "Quem paga" : "Favorecido"}
            </label>
            <input
              id="tx-pix-recipient"
              name="pixRecipient"
              required
              maxLength={80}
              placeholder="Nome de quem recebe"
              defaultValue={recurrence?.pixRecipient ?? ""}
              className={fieldClass}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="tx-pix-key" className={labelClass}>
              Chave Pix <span className="font-normal text-slate-500">(opcional)</span>
            </label>
            <input
              id="tx-pix-key"
              name="pixKey"
              maxLength={140}
              autoComplete="off"
              placeholder="CPF, CNPJ, e-mail, +55… ou aleatória"
              defaultValue={recurrence?.pixKey ?? ""}
              className={fieldClass}
            />
          </div>
          <p className="text-xs text-slate-500 sm:col-span-2">
            Cada data vira um lançamento “Pix {type === "income" ? "de" : "para"} …” na conta. O app registra; a
            transferência continua sendo feita no seu banco.
          </p>
        </div>
      ) : null}

      {!editing && type === "expense" && repeat === "none" ? (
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
          defaultValue={editing?.description ?? ""}
          className={fieldClass}
        />
      </div>

      <FormError state={state} />
      <SubmitButton pending={pending} />
    </form>
  );
}
