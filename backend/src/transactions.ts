import type { Pool } from "pg";
import { listDebtPayments } from "./debts.js";
import { listTransfers } from "./transfers.js";
import { invalid, notFound } from "./http.js";
import {
  type Fields, isId, parseDate, parseFlowType, parseId, parseMethod, parseOptionalId, parseOptionalText, parsePatch,
  parsePositiveAmount,
} from "./validation.js";

export const descriptionMaxLength = 200;
export const maxInstallments = 72;

interface TransactionInput {
  type: "income" | "expense";
  amount: string;
  date: string;
  /** O lançamento sai de uma conta ou de um cartão de crédito, nunca dos dois. */
  accountId: string | null;
  cardId: string | null;
  categoryId: string;
  description: string | null;
  /** "pix" num lançamento em conta; null nos demais. */
  method: "pix" | null;
}

export const transactionParsers = {
  type: parseFlowType,
  amount: parsePositiveAmount,
  date: parseDate,
  accountId: (value: unknown) => parseOptionalId(value, "Escolha uma conta."),
  cardId: (value: unknown) => parseOptionalId(value, "Escolha um cartão."),
  categoryId: (value: unknown) => parseId(value, "Escolha uma categoria."),
  description: (value: unknown) => parseOptionalText(value, "A descrição", descriptionMaxLength),
  method: parseMethod,
};

/** Número de parcelas de uma compra nova: ausente vale 1 (à vista). */
function parseInstallments(value: unknown) {
  if (value === undefined || value === null || value === "") return 1;
  const count = typeof value === "string" && /^\d{1,3}$/.test(value.trim()) ? Number(value) : value;
  if (!Number.isInteger(count) || (count as number) < 1 || (count as number) > maxInstallments) {
    invalid(`Informe de 1 a ${maxInstallments} parcelas.`);
  }
  return count as number;
}

export function parseNewTransaction(body: Fields): TransactionInput & { installments: number } {
  return {
    installments: parseInstallments(body.installments),
    type: transactionParsers.type(body.type),
    amount: transactionParsers.amount(body.amount),
    date: transactionParsers.date(body.date),
    accountId: transactionParsers.accountId(body.accountId),
    cardId: transactionParsers.cardId(body.cardId),
    categoryId: transactionParsers.categoryId(body.categoryId),
    description: transactionParsers.description(body.description),
    method: transactionParsers.method(body.method),
  };
}

/** Trocar a conta ou o cartão substitui a origem inteira: o campo ausente vira null. */
export function parseTransactionPatch(body: Fields) {
  const patch = parsePatch<TransactionInput>(body, transactionParsers);
  if ("accountId" in patch || "cardId" in patch) {
    patch.accountId ??= null;
    patch.cardId ??= null;
  }
  return patch;
}

function parseFilterId(value: unknown, message: string) {
  if (value === undefined || value === "") return null;
  if (!isId(value)) notFound(message);
  return value.toLowerCase();
}

/** Filtro opcional do extrato: ?account= ou ?card=. */
export function parseSourceFilter(query: Fields) {
  return {
    accountId: parseFilterId(query.account, "Conta não encontrada."),
    cardId: parseFilterId(query.card, "Cartão não encontrado."),
  };
}

const transactionColumns = `
  t.id, to_char(t.date, 'YYYY-MM-DD') AS date, t.description, t.type, t.amount::text AS amount,
  t.account_id AS "accountId", a.name AS "accountName",
  t.card_id AS "cardId", k.name AS "cardName", t.invoice_month AS "invoiceMonth",
  t.category_id AS "categoryId", c.name AS "categoryName", c.color AS "categoryColor",
  t.installment_group AS "installmentGroup", t.installment_number AS "installmentNumber",
  t.installment_count AS "installmentCount", t.recurrence_id AS "recurrenceId", t.method
`;
const transactionJoins = `
  FROM transactions t
  LEFT JOIN accounts a ON (a.user_id, a.id) = (t.user_id, t.account_id)
  LEFT JOIN credit_cards k ON (k.user_id, k.id) = (t.user_id, t.card_id)
  LEFT JOIN categories c ON (c.user_id, c.id) = (t.user_id, t.category_id)
`;
export const transactionOrder = "t.date DESC, t.created_at DESC, t.id DESC";

/** Lista lançamentos do usuário ($1) que atendem a "where", do mais recente ao mais antigo. */
export async function listTransactions(pool: Pool, where: string, params: unknown[]) {
  const { rows } = await pool.query(
    `SELECT ${transactionColumns} ${transactionJoins} WHERE t.user_id = $1 AND ${where} ORDER BY ${transactionOrder}`,
    params,
  );
  return rows;
}

const paymentColumns = `
  p.id, to_char(p.date, 'YYYY-MM-DD') AS date, p.amount::text AS amount, p.invoice_month AS "invoiceMonth",
  p.card_id AS "cardId", k.name AS "cardName", p.account_id AS "accountId", a.name AS "accountName"
`;

/** Lista pagamentos de fatura do usuário ($1) que atendem a "where". */
export async function listPayments(pool: Pool, where: string, params: unknown[]) {
  const { rows } = await pool.query(`
    SELECT ${paymentColumns}
    FROM card_payments p
    JOIN credit_cards k ON (k.user_id, k.id) = (p.user_id, p.card_id)
    JOIN accounts a ON (a.user_id, a.id) = (p.user_id, p.account_id)
    WHERE p.user_id = $1 AND ${where}
    ORDER BY p.date DESC, p.created_at DESC, p.id DESC
  `, params);
  return rows;
}

/** Origem e categoria de um lançamento ou de uma recorrência. */
type Source = Pick<TransactionInput, "type" | "accountId" | "cardId" | "method"> & { categoryId: string | null };

/**
 * Confere a origem (uma conta ou, só para despesas, um cartão) e a categoria:
 * todas precisam ser do usuário, e a categoria precisa ter o tipo do lançamento.
 */
export async function checkReferences(pool: Pool, userId: string, input: Source) {
  if ((input.accountId === null) === (input.cardId === null)) invalid("Escolha uma conta ou um cartão.");
  if (input.cardId && input.type !== "expense") invalid("Cartão de crédito só recebe despesas.");
  if (input.method === "pix" && !input.accountId) invalid("Pix sai de uma conta ou entra nela, não de um cartão.");
  const { rows: [check] } = await pool.query<{ source: boolean; category: boolean }>(`
    SELECT (EXISTS (SELECT 1 FROM accounts WHERE user_id = $1 AND id = $2)
            OR EXISTS (SELECT 1 FROM credit_cards WHERE user_id = $1 AND id = $3)) AS source,
           ($4::uuid IS NULL OR EXISTS (
             SELECT 1 FROM categories WHERE user_id = $1 AND id = $4 AND type = $5
           )) AS category
  `, [userId, input.accountId, input.cardId, input.categoryId, input.type]);
  if (!check.source) invalid(input.cardId ? "Escolha um cartão." : "Escolha uma conta.");
  if (!check.category) invalid("Escolha uma categoria do mesmo tipo do lançamento.");
}

type StoredTransaction = Omit<TransactionInput, "categoryId"> & { id: string; categoryId: string | null };

export function createTransactions(pool: Pool, timeZone: string) {
  async function findOne(userId: string, id: string) {
    const [row] = await listTransactions(pool, "t.id = $2", [userId, id]);
    if (!row) notFound("Lançamento não encontrado.");
    return row as StoredTransaction;
  }

  function referenceError(error: unknown): never {
    if ((error as { code?: string }).code === "23503") invalid("Escolha uma origem e uma categoria válidas.");
    throw error;
  }

  /** Fatura da compra, calculada pelos dias de fechamento e vencimento do cartão ($cardParam). */
  const invoiceOf = (cardParam: string, dateParam: string) => `(
    SELECT card_invoice_month(closing_day, due_day, ${dateParam}::date)
    FROM credit_cards WHERE user_id = $1 AND id = ${cardParam}
  )`;

  return {
    /**
     * Extrato do mês (pela data da compra), opcionalmente de uma conta ou de um cartão.
     * Pagamentos de fatura vêm à parte e não entram nos totais: as compras já contaram como despesa.
     * Transferências entre contas também vêm à parte: não são receita nem despesa.
     */
    async month(userId: string, month: string | null, filter: { accountId: string | null; cardId: string | null }) {
      const { rows: [period] } = await pool.query<{ monthKey: string; account: boolean; card: boolean }>(`
        SELECT COALESCE($2, to_char(CURRENT_TIMESTAMP AT TIME ZONE $3, 'YYYY-MM')) AS "monthKey",
               ($4::uuid IS NULL OR EXISTS (SELECT 1 FROM accounts WHERE user_id = $1 AND id = $4)) AS account,
               ($5::uuid IS NULL OR EXISTS (SELECT 1 FROM credit_cards WHERE user_id = $1 AND id = $5)) AS card
      `, [userId, month, timeZone, filter.accountId, filter.cardId]);
      if (!period.account) notFound("Conta não encontrada.");
      if (!period.card) notFound("Cartão não encontrado.");

      const params = [userId, period.monthKey, filter.accountId, filter.cardId];
      const inMonth = (column: string) =>
        `${column} >= to_date($2, 'YYYY-MM') AND ${column} < to_date($2, 'YYYY-MM') + interval '1 month'`;
      const [transactions, payments, transfers, debtPayments] = await Promise.all([
        listTransactions(pool, `${inMonth("t.date")}
          AND ($3::uuid IS NULL OR t.account_id = $3) AND ($4::uuid IS NULL OR t.card_id = $4)`, params),
        listPayments(pool, `${inMonth("p.date")}
          AND ($3::uuid IS NULL OR p.account_id = $3) AND ($4::uuid IS NULL OR p.card_id = $4)`, params),
        // Transferências não têm cartão: com filtro de cartão, não aparece nenhuma.
        listTransfers(pool, `${inMonth("t.date")} AND $4::uuid IS NULL
          AND ($3::uuid IS NULL OR $3 IN (t.from_account_id, t.to_account_id))`, params),
        // Pagamentos de dívida: com filtro de conta, só os feitos com ela; com filtro de cartão, nenhum.
        listDebtPayments(pool, `${inMonth("p.date")} AND $4::uuid IS NULL
          AND ($3::uuid IS NULL OR p.account_id = $3)`, params),
      ]);
      const sum = (type: string) => transactions
        .filter((item) => item.type === type)
        .reduce((total, item) => total + Math.round(Number(item.amount) * 100), 0);
      const income = sum("income");
      const expense = sum("expense");
      const cents = (value: number) => (value / 100).toFixed(2);
      return {
        monthKey: period.monthKey,
        income: cents(income),
        expense: cents(expense),
        balance: cents(income - expense),
        transactions,
        payments,
        transfers,
        debtPayments,
      };
    },

    /**
     * Cria o lançamento. Uma despesa em N parcelas vira N lançamentos do mesmo grupo: o valor é o
     * total, dividido em centavos (a sobra vai na primeira), um mês após o outro. No cartão, as
     * parcelas caem em faturas seguidas a partir da fatura da compra. Responde a primeira parcela.
     */
    async create(userId: string, { installments, ...input }: TransactionInput & { installments: number }) {
      if (installments > 1 && input.type !== "expense") invalid("Só despesas podem ser parceladas.");
      await checkReferences(pool, userId, input);
      const total = Math.round(Number(input.amount) * 100);
      const base = Math.floor(total / installments);
      if (base === 0) invalid("O valor é pequeno demais para tantas parcelas.");
      const amounts = Array.from({ length: installments }, (_, index) =>
        ((base + (index === 0 ? total - base * installments : 0)) / 100).toFixed(2));
      const { rows } = await pool.query<{ id: string; number: number | null }>(`
        INSERT INTO transactions (
          user_id, account_id, card_id, invoice_month, category_id, amount, description, date, type,
          installment_group, installment_number, installment_count, method
        )
        SELECT $1, $2, $3,
               to_char(to_date(fi.invoice, 'YYYY-MM') + make_interval(months => p.k::int - 1), 'YYYY-MM'),
               $4, p.amount::numeric, $5, ($6::date + make_interval(months => p.k::int - 1))::date, $7,
               CASE WHEN $9::int > 1 THEN grp.id END,
               CASE WHEN $9::int > 1 THEN p.k END,
               CASE WHEN $9::int > 1 THEN $9::int END,
               $10
        FROM unnest($8::text[]) WITH ORDINALITY AS p(amount, k)
        CROSS JOIN (SELECT ${invoiceOf("$3", "$6")} AS invoice) fi
        CROSS JOIN (SELECT gen_random_uuid() AS id) grp
        RETURNING id, installment_number AS number
      `, [
        userId, input.accountId, input.cardId, input.categoryId, input.description, input.date, input.type,
        amounts, installments, input.method,
      ]).catch(referenceError);
      const first = rows.find(({ number }) => number === null || number === 1) ?? rows[0];
      return findOne(userId, first.id);
    },

    async update(userId: string, id: string, patch: Partial<TransactionInput>) {
      const next = { ...(await findOne(userId, id)), ...patch };
      await checkReferences(pool, userId, next);
      // A fatura só é recalculada quando o cartão ou a data mudam; mudar o fechamento do cartão
      // depois não move compras antigas.
      const { rowCount } = await pool.query(`
        UPDATE transactions SET
          account_id = $3, card_id = $4, category_id = $5, amount = $6::numeric, description = $7,
          date = $8::date, type = $9, method = $10,
          invoice_month = CASE
            WHEN $4::uuid IS NULL THEN NULL
            WHEN card_id = $4 AND date = $8::date THEN invoice_month
            ELSE ${invoiceOf("$4", "$8")}
          END
        WHERE user_id = $1 AND id = $2
      `, [
        userId, id, next.accountId, next.cardId, next.categoryId, next.amount, next.description, next.date,
        next.type, next.method,
      ]).catch(referenceError);
      if (!rowCount) notFound("Lançamento não encontrado.");
      return findOne(userId, id);
    },

    /** Com allInstallments, exclui todas as parcelas do grupo do lançamento. */
    async remove(userId: string, id: string, allInstallments = false) {
      const { rowCount } = await pool.query(`
        DELETE FROM transactions
        WHERE user_id = $1 AND (id = $2 OR ($3 AND installment_group = (
          SELECT installment_group FROM transactions WHERE user_id = $1 AND id = $2
        )))
      `, [userId, id, allInstallments]);
      if (!rowCount) notFound("Lançamento não encontrado.");
    },
  };
}
