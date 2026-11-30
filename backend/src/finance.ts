import type { Pool } from "pg";

export function createFinanceQueries(pool: Pool, timeZone: string) {
  return {
    async dashboard(userId: string) {
      const { rows: [row] } = await pool.query(`
        WITH clock AS (
          SELECT date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE $2)::date AS month
        ), monthly AS (
          SELECT date_trunc('month', date::timestamp)::date AS month,
                 COALESCE(sum(amount) FILTER (WHERE type = 'income'), 0.00) AS income,
                 COALESCE(sum(amount) FILTER (WHERE type = 'expense'), 0.00) AS expense
          FROM transactions CROSS JOIN clock c
          WHERE user_id = $1
            AND date >= c.month - interval '5 months' AND date < c.month + interval '1 month'
          GROUP BY 1
        ), categories_total AS (
          SELECT COALESCE(c.name, 'Sem categoria') AS name,
                 COALESCE(c.color, '#94a3b8') AS color,
                 sum(t.amount) AS value
          FROM transactions t
          JOIN clock k ON t.date >= k.month AND t.date < k.month + interval '1 month'
          LEFT JOIN categories c ON (c.user_id, c.id) = (t.user_id, t.category_id)
          WHERE t.user_id = $1 AND t.type = 'expense'
          GROUP BY 1, 2
        )
        SELECT to_char(clock.month, 'YYYY-MM') AS "monthKey",
               (SELECT COALESCE(sum(CASE type WHEN 'income' THEN amount ELSE -amount END), 0.00)::text
                FROM transactions WHERE user_id = $1) AS balance,
               COALESCE(current.income, 0.00)::text AS "monthIncome",
               COALESCE(current.expense, 0.00)::text AS "monthExpense",
               (COALESCE(current.income, 0.00) - COALESCE(current.expense, 0.00))::text AS "monthResult",
               (SELECT json_agg(json_build_object(
                         'key', to_char(series.month, 'YYYY-MM'),
                         'income', COALESCE(m.income, 0.00)::text,
                         'expense', COALESCE(m.expense, 0.00)::text
                       ) ORDER BY series.month)
                FROM generate_series(clock.month - interval '5 months', clock.month, '1 month') AS series(month)
                LEFT JOIN monthly m ON m.month = series.month) AS "monthlyBars",
               (SELECT COALESCE(json_agg(json_build_object('name', name, 'color', color, 'value', value::text)
                                ORDER BY value DESC, name), '[]'::json)
                FROM categories_total) AS "categoryExpenses"
        FROM clock LEFT JOIN monthly current ON current.month = clock.month
      `, [userId, timeZone]);
      return row;
    },

    async transactions(userId: string) {
      const { rows } = await pool.query(`
        SELECT t.id, to_char(t.date, 'YYYY-MM-DD') AS date, t.description, t.type, t.amount::text,
               c.name AS "categoryName", c.color AS "categoryColor"
        FROM transactions t
        LEFT JOIN categories c ON (c.user_id, c.id) = (t.user_id, t.category_id)
        WHERE t.user_id = $1
        ORDER BY t.date DESC, t.created_at DESC, t.id DESC
        LIMIT 50
      `, [userId]);
      return rows;
    },

    async budgets(userId: string) {
      const { rows: [row] } = await pool.query(`
        WITH clock AS (
          SELECT date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE $2)::date AS month
        ), spending AS (
          SELECT t.category_id, sum(t.amount) AS amount
          FROM transactions t CROSS JOIN clock k
          WHERE t.user_id = $1 AND t.type = 'expense'
            AND t.date >= k.month AND t.date < k.month + interval '1 month'
          GROUP BY t.category_id
        )
        SELECT to_char(k.month, 'YYYY-MM') AS "monthKey",
               (SELECT COALESCE(json_agg(json_build_object(
                  'id', b.id, 'name', c.name, 'limit', b.limit_amount::text,
                  'spent', COALESCE(s.amount, 0.00)::text
                ) ORDER BY c.name, b.id), '[]'::json)
                FROM budgets b
                JOIN categories c ON (c.user_id, c.id) = (b.user_id, b.category_id)
                LEFT JOIN spending s ON s.category_id = b.category_id
                WHERE b.user_id = $1 AND b.month = to_char(k.month, 'YYYY-MM')) AS budgets
        FROM clock k
      `, [userId, timeZone]);
      return row;
    },
  };
}
