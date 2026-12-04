import type { Pool } from "pg";

export function createFinanceQueries(pool: Pool, timeZone: string) {
  return {
    /**
     * Painel do mês informado ("AAAA-MM"), ou do mês corrente. Receitas, despesas, gráficos e
     * categorias seguem o mês; o saldo é sempre o de hoje.
     */
    async dashboard(userId: string, month: string | null = null) {
      const { rows: [row] } = await pool.query(`
        WITH today AS (
          SELECT date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE $2)::date AS month
        ), clock AS (
          SELECT COALESCE(to_date($3, 'YYYY-MM'), today.month) AS month FROM today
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
               (SELECT to_char(month, 'YYYY-MM') FROM today) AS "currentMonthKey",
               ((SELECT COALESCE(sum(initial_balance), 0.00) FROM accounts WHERE user_id = $1)
                + (SELECT COALESCE(sum(CASE type WHEN 'income' THEN amount ELSE -amount END), 0.00)
                   FROM transactions WHERE user_id = $1 AND account_id IS NOT NULL)
                - (SELECT COALESCE(sum(amount), 0.00) FROM card_payments WHERE user_id = $1)
                + (SELECT COALESCE(sum(CASE type WHEN 'buy' THEN -amount ELSE amount END), 0.00)
                   FROM investment_movements WHERE user_id = $1 AND cash_account_id IS NOT NULL))::text AS balance,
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
      `, [userId, timeZone, month]);
      return row;
    },
  };
}
