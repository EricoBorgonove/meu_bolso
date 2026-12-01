import type { Pool } from "pg";
import { invalid, notFound } from "./http.js";
import {
  type Fields, isId, parseDate, parseFlowType, parseId, parseOptionalText, parsePatch,
  parsePositiveAmount,
} from "./validation.js";

export const descriptionMaxLength = 200;

interface TransactionInput {
  type: "income" | "expense";
  amount: string;
  date: string;
  accountId: string;
  categoryId: string;
  description: string | null;
}

const parsers = {
  type: parseFlowType,
  amount: parsePositiveAmount,
  date: parseDate,
  accountId: (value: unknown) => parseId(value, "Escolha uma conta."),
  categoryId: (value: unknown) => parseId(value, "Escolha uma categoria."),
  description: (value: unknown) => parseOptionalText(value, "A descrição", descriptionMaxLength),
};

export function parseNewTransaction(body: Fields): TransactionInput {
  return {
    type: parsers.type(body.type),
    amount: parsers.amount(body.amount),
    date: parsers.date(body.date),
    accountId: parsers.accountId(body.accountId),
    categoryId: parsers.categoryId(body.categoryId),
    description: parsers.description(body.description),
  };
}

export function parseTransactionPatch(body: Fields) {
  return parsePatch<TransactionInput>(body, parsers);
}

export function parseAccountFilter(value: unknown) {
  if (value === undefined || value === "") return null;
  if (!isId(value)) notFound("Conta não encontrada.");
  return value.toLowerCase();
}

const transactionSelect = `
  SELECT t.id, to_char(t.date, 'YYYY-MM-DD') AS date, t.description, t.type, t.amount::text,
         t.account_id AS "accountId", a.name AS "accountName",
         t.category_id AS "categoryId", c.name AS "categoryName", c.color AS "categoryColor",
         t.created_at
  FROM transactions t
  JOIN accounts a ON (a.user_id, a.id) = (t.user_id, t.account_id)
  LEFT JOIN categories c ON (c.user_id, c.id) = (t.user_id, t.category_id)
`;

type StoredTransaction = Omit<TransactionInput, "categoryId"> & { id: string; categoryId: string | null };

export function createTransactions(pool: Pool, timeZone: string) {
  async function findOne(userId: string, id: string) {
    const { rows: [row] } = await pool.query(
      `SELECT id, date, description, type, amount, "accountId", "accountName", "categoryId",
              "categoryName", "categoryColor"
       FROM (${transactionSelect} WHERE t.user_id = $1 AND t.id = $2) item`,
      [userId, id],
    );
    if (!row) notFound("Lançamento não encontrado.");
    return row as StoredTransaction;
  }

  /** Confere se a conta e a categoria pertencem ao usuário e se a categoria tem o tipo do lançamento. */
  async function checkReferences(userId: string, input: Omit<StoredTransaction, "id">) {
    const { rows: [check] } = await pool.query<{ account: boolean; category: boolean }>(`
      SELECT EXISTS (SELECT 1 FROM accounts WHERE user_id = $1 AND id = $2) AS account,
             ($3::uuid IS NULL OR EXISTS (
               SELECT 1 FROM categories WHERE user_id = $1 AND id = $3 AND type = $4
             )) AS category
    `, [userId, input.accountId, input.categoryId, input.type]);
    if (!check.account) invalid("Escolha uma conta.");
    if (!check.category) invalid("Escolha uma categoria do mesmo tipo do lançamento.");
  }

  function referenceError(error: unknown): never {
    if ((error as { code?: string }).code === "23503") invalid("Escolha uma conta e uma categoria válidas.");
    throw error;
  }

  return {
    async month(userId: string, month: string | null, accountId: string | null) {
      if (accountId) {
        const { rowCount } = await pool.query(
          "SELECT 1 FROM accounts WHERE user_id = $1 AND id = $2",
          [userId, accountId],
        );
        if (!rowCount) notFound("Conta não encontrada.");
      }
      const { rows: [row] } = await pool.query(`
        WITH period AS (
          SELECT COALESCE(to_date($2, 'YYYY-MM'),
                          date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE $3)::date) AS month
        ), items AS (
          ${transactionSelect}
          CROSS JOIN period p
          WHERE t.user_id = $1 AND ($4::uuid IS NULL OR t.account_id = $4)
            AND t.date >= p.month AND t.date < p.month + interval '1 month'
        ), totals AS (
          SELECT COALESCE(sum(amount::numeric) FILTER (WHERE type = 'income'), 0.00) AS income,
                 COALESCE(sum(amount::numeric) FILTER (WHERE type = 'expense'), 0.00) AS expense
          FROM items
        )
        SELECT to_char(p.month, 'YYYY-MM') AS "monthKey",
               totals.income::text AS income,
               totals.expense::text AS expense,
               (totals.income - totals.expense)::text AS balance,
               (SELECT COALESCE(json_agg(json_build_object(
                         'id', id, 'date', date, 'description', description, 'type', type,
                         'amount', amount, 'accountId', "accountId", 'accountName', "accountName",
                         'categoryId', "categoryId", 'categoryName', "categoryName",
                         'categoryColor', "categoryColor"
                       ) ORDER BY date DESC, created_at DESC, id DESC), '[]'::json)
                FROM items) AS transactions
        FROM period p CROSS JOIN totals
      `, [userId, month, timeZone, accountId]);
      return row;
    },

    async create(userId: string, input: TransactionInput) {
      await checkReferences(userId, input);
      const { rows: [row] } = await pool.query<{ id: string }>(`
        INSERT INTO transactions (user_id, account_id, category_id, amount, description, date, type)
        VALUES ($1, $2, $3, $4::numeric, $5, $6::date, $7)
        RETURNING id
      `, [
        userId, input.accountId, input.categoryId, input.amount, input.description, input.date, input.type,
      ]).catch(referenceError);
      return findOne(userId, row.id);
    },

    async update(userId: string, id: string, patch: Partial<TransactionInput>) {
      const next = { ...(await findOne(userId, id)), ...patch };
      await checkReferences(userId, next);
      const { rowCount } = await pool.query(`
        UPDATE transactions SET
          account_id = $3, category_id = $4, amount = $5::numeric, description = $6, date = $7::date, type = $8
        WHERE user_id = $1 AND id = $2
      `, [
        userId, id, next.accountId, next.categoryId, next.amount, next.description, next.date, next.type,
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
