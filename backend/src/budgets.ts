import type { Pool } from "pg";
import { conflict, invalid, notFound } from "./http.js";
import { type Fields, parseId, parseMonth, parsePositiveAmount } from "./validation.js";

interface BudgetInput {
  categoryId: string;
  month: string;
  limit: string;
}

export function parseNewBudget(body: Fields): BudgetInput {
  const month = parseMonth(body.month);
  if (!month) invalid("Informe o mês no formato AAAA-MM.");
  return {
    categoryId: parseId(body.categoryId, "Escolha uma categoria de despesa."),
    month,
    limit: parsePositiveAmount(body.limit),
  };
}

export function parseBudgetPatch(body: Fields) {
  if (!("limit" in body)) invalid("Nenhum campo para alterar.");
  return { limit: parsePositiveAmount(body.limit) };
}

/**
 * Orçamento é o teto de gastos de uma categoria de despesa em um mês. O gasto conta todas as
 * despesas da categoria pela data do lançamento, saiam elas de uma conta ou de um cartão.
 */
export function createBudgets(pool: Pool, timeZone: string) {
  async function list(userId: string, month: string | null) {
    const { rows: [row] } = await pool.query(`
      WITH period AS (
        SELECT COALESCE(to_date($2, 'YYYY-MM'),
                        date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE $3)::date) AS month
      ), spending AS (
        SELECT t.category_id, sum(t.amount) AS amount
        FROM transactions t CROSS JOIN period p
        WHERE t.user_id = $1 AND t.type = 'expense'
          AND t.date >= p.month AND t.date < p.month + interval '1 month'
        GROUP BY t.category_id
      )
      SELECT to_char(p.month, 'YYYY-MM') AS "monthKey",
             (SELECT COALESCE(json_agg(json_build_object(
                'id', b.id, 'categoryId', c.id, 'name', c.name, 'color', c.color,
                'limit', b.limit_amount::text, 'spent', COALESCE(s.amount, 0.00)::text
              ) ORDER BY lower(c.name), b.id), '[]'::json)
              FROM budgets b
              JOIN categories c ON (c.user_id, c.id) = (b.user_id, b.category_id)
              LEFT JOIN spending s ON s.category_id = b.category_id
              WHERE b.user_id = $1 AND b.month = to_char(p.month, 'YYYY-MM')) AS budgets,
             (SELECT count(*)::int FROM budgets
              WHERE user_id = $1 AND month = to_char(p.month - interval '1 month', 'YYYY-MM'))
               AS "previousMonthCount"
      FROM period p
    `, [userId, month, timeZone]);
    return row;
  }

  return {
    month: list,

    async create(userId: string, input: BudgetInput) {
      const { rowCount } = await pool.query(
        "SELECT 1 FROM categories WHERE user_id = $1 AND id = $2 AND type = 'expense'",
        [userId, input.categoryId],
      );
      if (!rowCount) invalid("Escolha uma categoria de despesa.");
      await pool.query(`
        INSERT INTO budgets (user_id, category_id, month, limit_amount) VALUES ($1, $2, $3, $4::numeric)
      `, [userId, input.categoryId, input.month, input.limit]).catch((error: { code?: string }) => {
        if (error.code === "23505") conflict("Esta categoria já tem orçamento neste mês.");
        throw error;
      });
      return list(userId, input.month);
    },

    async update(userId: string, id: string, patch: { limit: string }) {
      const { rows: [row] } = await pool.query<{ month: string }>(
        "UPDATE budgets SET limit_amount = $3::numeric WHERE user_id = $1 AND id = $2 RETURNING month",
        [userId, id, patch.limit],
      );
      if (!row) notFound("Orçamento não encontrado.");
      return list(userId, row.month);
    },

    async remove(userId: string, id: string) {
      const { rowCount } = await pool.query("DELETE FROM budgets WHERE user_id = $1 AND id = $2", [userId, id]);
      if (!rowCount) notFound("Orçamento não encontrado.");
    },

    /** Copia os tetos do mês anterior para as categorias que ainda não têm orçamento no mês. */
    async copyPrevious(userId: string, month: string) {
      await pool.query(`
        INSERT INTO budgets (user_id, category_id, month, limit_amount)
        SELECT user_id, category_id, $2, limit_amount FROM budgets
        WHERE user_id = $1 AND month = to_char(to_date($2, 'YYYY-MM') - interval '1 month', 'YYYY-MM')
        ON CONFLICT (user_id, month, category_id) DO NOTHING
      `, [userId, month]);
      return list(userId, month);
    },
  };
}
