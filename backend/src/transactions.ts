import type { Pool } from "pg";
import { invalid, notFound } from "./http.js";
import {
  type Fields, isId, parseDate, parseFlowType, parseId, parseOptionalId, parseOptionalText, parsePatch,
  parsePositiveAmount,
} from "./validation.js";

export const descriptionMaxLength = 200;

interface TransactionInput {
  type: "income" | "expense";
  amount: string;
  date: string;
  /** O lançamento sai de uma conta ou de um cartão de crédito, nunca dos dois. */
  accountId: string | null;
  cardId: string | null;
  categoryId: string;
  description: string | null;
}

const parsers = {
  type: parseFlowType,
  amount: parsePositiveAmount,
  date: parseDate,
  accountId: (value: unknown) => parseOptionalId(value, "Escolha uma conta."),
  cardId: (value: unknown) => parseOptionalId(value, "Escolha um cartão."),
  categoryId: (value: unknown) => parseId(value, "Escolha uma categoria."),
  description: (value: unknown) => parseOptionalText(value, "A descrição", descriptionMaxLength),
};

export function parseNewTransaction(body: Fields): TransactionInput {
  return {
    type: parsers.type(body.type),
    amount: parsers.amount(body.amount),
    date: parsers.date(body.date),
    accountId: parsers.accountId(body.accountId),
    cardId: parsers.cardId(body.cardId),
    categoryId: parsers.categoryId(body.categoryId),
    description: parsers.description(body.description),
  };
}

/** Trocar a conta ou o cartão substitui a origem inteira: o campo ausente vira null. */
export function parseTransactionPatch(body: Fields) {
  const patch = parsePatch<TransactionInput>(body, parsers);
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
  t.category_id AS "categoryId", c.name AS "categoryName", c.color AS "categoryColor"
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

type StoredTransaction = Omit<TransactionInput, "categoryId"> & { id: string; categoryId: string | null };

export function createTransactions(pool: Pool, timeZone: string) {
  async function findOne(userId: string, id: string) {
    const [row] = await listTransactions(pool, "t.id = $2", [userId, id]);
    if (!row) notFound("Lançamento não encontrado.");
    return row as StoredTransaction;
  }

  /**
   * Confere a origem (uma conta ou, só para despesas, um cartão) e a categoria:
   * todas precisam ser do usuário, e a categoria precisa ter o tipo do lançamento.
   */
  async function checkReferences(userId: string, input: Omit<StoredTransaction, "id">) {
    if ((input.accountId === null) === (input.cardId === null)) invalid("Escolha uma conta ou um cartão.");
    if (input.cardId && input.type !== "expense") invalid("Cartão de crédito só recebe despesas.");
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
      const [transactions, payments] = await Promise.all([
        listTransactions(pool, `${inMonth("t.date")}
          AND ($3::uuid IS NULL OR t.account_id = $3) AND ($4::uuid IS NULL OR t.card_id = $4)`, params),
        listPayments(pool, `${inMonth("p.date")}
          AND ($3::uuid IS NULL OR p.account_id = $3) AND ($4::uuid IS NULL OR p.card_id = $4)`, params),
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
      };
    },

    async create(userId: string, input: TransactionInput) {
      await checkReferences(userId, input);
      const { rows: [row] } = await pool.query<{ id: string }>(`
        INSERT INTO transactions
          (user_id, account_id, card_id, invoice_month, category_id, amount, description, date, type)
        VALUES ($1, $2, $3, ${invoiceOf("$3", "$7")}, $4, $5::numeric, $6, $7::date, $8)
        RETURNING id
      `, [
        userId, input.accountId, input.cardId, input.categoryId, input.amount, input.description, input.date,
        input.type,
      ]).catch(referenceError);
      return findOne(userId, row.id);
    },

    async update(userId: string, id: string, patch: Partial<TransactionInput>) {
      const next = { ...(await findOne(userId, id)), ...patch };
      await checkReferences(userId, next);
      // A fatura só é recalculada quando o cartão ou a data mudam; mudar o fechamento do cartão
      // depois não move compras antigas.
      const { rowCount } = await pool.query(`
        UPDATE transactions SET
          account_id = $3, card_id = $4, category_id = $5, amount = $6::numeric, description = $7,
          date = $8::date, type = $9,
          invoice_month = CASE
            WHEN $4::uuid IS NULL THEN NULL
            WHEN card_id = $4 AND date = $8::date THEN invoice_month
            ELSE ${invoiceOf("$4", "$8")}
          END
        WHERE user_id = $1 AND id = $2
      `, [
        userId, id, next.accountId, next.cardId, next.categoryId, next.amount, next.description, next.date,
        next.type,
      ]).catch(referenceError);
      if (!rowCount) notFound("Lançamento não encontrado.");
      return findOne(userId, id);
    },

    async remove(userId: string, id: string) {
      const { rowCount } = await pool.query(
        "DELETE FROM transactions WHERE user_id = $1 AND id = $2",
        [userId, id],
      );
      if (!rowCount) notFound("Lançamento não encontrado.");
    },
  };
}
