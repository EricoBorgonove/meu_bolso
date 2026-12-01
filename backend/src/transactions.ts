import type { Pool } from "pg";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const descriptionMaxLength = 200;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;

interface TransactionInput {
  type?: "income" | "expense";
  amount?: string;
  date?: string;
  categoryId?: string;
  description?: string | null;
}

function invalid(message: string): never {
  throw new HttpError(400, message);
}

function parseType(value: unknown) {
  if (value !== "income" && value !== "expense") invalid("Informe o tipo: receita ou despesa.");
  return value;
}

function parseAmount(value: unknown) {
  const text = typeof value === "number" ? String(value) : value;
  if (typeof text !== "string" || !/^\d{1,12}(\.\d{1,2})?$/.test(text) || Number(text) <= 0) {
    invalid("Informe um valor maior que zero, com até duas casas decimais.");
  }
  return text;
}

function parseDate(value: unknown) {
  const match = typeof value === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  if (match) {
    const [year, month, day] = match.slice(1).map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (year >= 1900 && date.getUTCMonth() === month - 1 && date.getUTCDate() === day) return value as string;
  }
  return invalid("Informe uma data válida no formato AAAA-MM-DD.");
}

function parseCategoryId(value: unknown) {
  if (typeof value !== "string" || !uuidPattern.test(value)) invalid("Escolha uma categoria.");
  return value.toLowerCase();
}

function parseDescription(value: unknown) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") invalid("Descrição inválida.");
  const text = value.trim();
  if (text.length > descriptionMaxLength) {
    invalid(`A descrição deve ter no máximo ${descriptionMaxLength} caracteres.`);
  }
  return text || null;
}

function body(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) invalid("Requisição inválida.");
  return value as Record<string, unknown>;
}

export function parseNewTransaction(value: unknown): Required<TransactionInput> {
  const input = body(value);
  return {
    type: parseType(input.type),
    amount: parseAmount(input.amount),
    date: parseDate(input.date),
    categoryId: parseCategoryId(input.categoryId),
    description: parseDescription(input.description),
  };
}

export function parseTransactionPatch(value: unknown): TransactionInput {
  const input = body(value);
  const patch: TransactionInput = {};
  if ("type" in input) patch.type = parseType(input.type);
  if ("amount" in input) patch.amount = parseAmount(input.amount);
  if ("date" in input) patch.date = parseDate(input.date);
  if ("categoryId" in input) patch.categoryId = parseCategoryId(input.categoryId);
  if ("description" in input) patch.description = parseDescription(input.description);
  if (Object.keys(patch).length === 0) invalid("Nenhum campo para alterar.");
  return patch;
}

export function parseMonth(value: unknown) {
  if (value === undefined) return null;
  if (typeof value !== "string" || !monthPattern.test(value)) invalid("Informe o mês no formato AAAA-MM.");
  return value;
}

export function isId(value: string) {
  return uuidPattern.test(value);
}

const transactionColumns = `
  t.id, to_char(t.date, 'YYYY-MM-DD') AS date, t.description, t.type, t.amount::text,
  t.category_id AS "categoryId", c.name AS "categoryName", c.color AS "categoryColor"
`;

export function createTransactionCommands(pool: Pool, timeZone: string) {
  async function findOne(userId: string, id: string) {
    const { rows: [row] } = await pool.query(`
      SELECT ${transactionColumns}
      FROM transactions t
      LEFT JOIN categories c ON (c.user_id, c.id) = (t.user_id, t.category_id)
      WHERE t.user_id = $1 AND t.id = $2
    `, [userId, id]);
    return row;
  }

  return {
    async categories(userId: string) {
      const { rows } = await pool.query(`
        SELECT id, name, type, color FROM categories
        WHERE user_id = $1
        ORDER BY type DESC, name, id
      `, [userId]);
      return rows;
    },

    async month(userId: string, month: string | null) {
      const { rows: [row] } = await pool.query(`
        WITH period AS (
          SELECT COALESCE(to_date($2, 'YYYY-MM'),
                          date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE $3)::date) AS month
        ), items AS (
          SELECT ${transactionColumns}, t.created_at
          FROM transactions t
          CROSS JOIN period p
          LEFT JOIN categories c ON (c.user_id, c.id) = (t.user_id, t.category_id)
          WHERE t.user_id = $1 AND t.date >= p.month AND t.date < p.month + interval '1 month'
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
                         'amount', amount, 'categoryId', "categoryId",
                         'categoryName', "categoryName", 'categoryColor', "categoryColor"
                       ) ORDER BY date DESC, created_at DESC, id DESC), '[]'::json)
                FROM items) AS transactions
        FROM period p CROSS JOIN totals
      `, [userId, month, timeZone]);
      return row;
    },

    async create(userId: string, input: Required<TransactionInput>) {
      const { rows: [row] } = await pool.query<{ id: string }>(`
        INSERT INTO transactions (user_id, category_id, amount, description, date, type)
        SELECT $1, c.id, $3::numeric, $4, $5::date, $6
        FROM categories c
        WHERE c.user_id = $1 AND c.id = $2 AND c.type = $6
        RETURNING id
      `, [userId, input.categoryId, input.amount, input.description, input.date, input.type]);
      if (!row) invalid("Escolha uma categoria do mesmo tipo do lançamento.");
      return findOne(userId, row.id);
    },

    async update(userId: string, id: string, patch: TransactionInput) {
      const { rows: [row] } = await pool.query<{ id: string }>(`
        UPDATE transactions t SET
          type = COALESCE($3, t.type),
          amount = COALESCE($4::numeric, t.amount),
          date = COALESCE($5::date, t.date),
          category_id = COALESCE($6::uuid, t.category_id),
          description = CASE WHEN $7 THEN $8 ELSE t.description END
        WHERE t.user_id = $1 AND t.id = $2
          AND (COALESCE($6::uuid, t.category_id) IS NULL OR EXISTS (
            SELECT 1 FROM categories c
            WHERE c.user_id = $1 AND c.id = COALESCE($6::uuid, t.category_id)
              AND c.type = COALESCE($3, t.type)
          ))
        RETURNING t.id
      `, [
        userId, id, patch.type ?? null, patch.amount ?? null, patch.date ?? null,
        patch.categoryId ?? null, "description" in patch, patch.description ?? null,
      ]);
      if (!row) {
        if (!(await findOne(userId, id))) throw new HttpError(404, "Lançamento não encontrado.");
        invalid("Escolha uma categoria do mesmo tipo do lançamento.");
      }
      return findOne(userId, row.id);
    },

    async remove(userId: string, id: string) {
      const { rowCount } = await pool.query(
        "DELETE FROM transactions WHERE user_id = $1 AND id = $2",
        [userId, id],
      );
      if (!rowCount) throw new HttpError(404, "Lançamento não encontrado.");
    },
  };
}
