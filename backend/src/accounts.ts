import type { Pool } from "pg";
import { conflict, invalid, notFound } from "./http.js";
import { type Fields, parseBalance, parsePatch, parseRequiredText } from "./validation.js";

export const accountTypes = ["checking", "savings", "wallet", "investment", "other"] as const;
type AccountType = (typeof accountTypes)[number];

interface AccountInput {
  name: string;
  type: AccountType;
  initialBalance: string;
  includeInTotal: boolean;
}

const parsers = {
  name: (value: unknown) => parseRequiredText(value, "O nome", 60),
  type: (value: unknown) => {
    if (!accountTypes.includes(value as AccountType)) invalid("Escolha um tipo de conta válido.");
    return value as AccountType;
  },
  initialBalance: parseBalance,
  includeInTotal: (value: unknown) => {
    if (typeof value !== "boolean") invalid("Informe se a conta entra no saldo total.");
    return value;
  },
};

export function parseNewAccount(body: Fields): AccountInput {
  return {
    name: parsers.name(body.name),
    type: parsers.type(body.type),
    initialBalance: parsers.initialBalance(body.initialBalance),
    includeInTotal: body.includeInTotal === undefined ? true : parsers.includeInTotal(body.includeInTotal),
  };
}

export function parseAccountPatch(body: Fields) {
  return parsePatch<AccountInput>(body, parsers);
}

function constraint(error: unknown): never {
  const code = (error as { code?: string }).code;
  if (code === "23505") conflict("Já existe uma conta com este nome.");
  if (code === "23503") conflict("Esta conta tem lançamentos, transferências, pagamentos de fatura ou de dívida, recorrências ou movimentações de investimento. Exclua ou mova-os antes de excluí-la.");
  throw error;
}

/**
 * Saldo = saldo inicial + receitas − despesas da conta − faturas de cartão pagas com ela
 * − aportes em investimentos + resgates e proventos que voltaram para ela
 * + transferências recebidas − transferências enviadas − pagamentos de dívida feitos com ela.
 * Contas com include_in_total falso não somam no saldo total do usuário.
 */
export const accountSelect = `
  SELECT a.id, a.name, a.type, a.initial_balance::text AS "initialBalance",
         a.include_in_total AS "includeInTotal",
         (a.initial_balance + flows.total - payments.total + investing.total + moved.total - debts.total)::text AS balance,
         flows.count AS "transactionCount"
  FROM accounts a
  CROSS JOIN LATERAL (
    SELECT COALESCE(sum(CASE type WHEN 'income' THEN amount ELSE -amount END), 0.00) AS total,
           count(*)::int AS count
    FROM transactions WHERE (user_id, account_id) = (a.user_id, a.id)
  ) flows
  CROSS JOIN LATERAL (
    SELECT COALESCE(sum(amount), 0.00) AS total
    FROM card_payments WHERE (user_id, account_id) = (a.user_id, a.id)
  ) payments
  CROSS JOIN LATERAL (
    SELECT COALESCE(sum(CASE type WHEN 'buy' THEN -amount ELSE amount END), 0.00) AS total
    FROM investment_movements WHERE (user_id, cash_account_id) = (a.user_id, a.id)
  ) investing
  CROSS JOIN LATERAL (
    SELECT COALESCE(sum(CASE WHEN to_account_id = a.id THEN amount ELSE -amount END), 0.00) AS total
    FROM transfers WHERE user_id = a.user_id AND a.id IN (from_account_id, to_account_id)
  ) moved
  CROSS JOIN LATERAL (
    SELECT COALESCE(sum(amount), 0.00) AS total
    FROM debt_payments WHERE (user_id, account_id) = (a.user_id, a.id)
  ) debts
`;

export function createAccounts(pool: Pool) {
  async function findOne(userId: string, id: string) {
    const { rows: [row] } = await pool.query(
      `${accountSelect} WHERE a.user_id = $1 AND a.id = $2`,
      [userId, id],
    );
    if (!row) notFound("Conta não encontrada.");
    return row;
  }

  return {
    async list(userId: string) {
      const { rows } = await pool.query(
        `${accountSelect} WHERE a.user_id = $1 ORDER BY lower(a.name), a.id`,
        [userId],
      );
      return rows;
    },

    async create(userId: string, input: AccountInput) {
      const { rows: [row] } = await pool.query<{ id: string }>(`
        INSERT INTO accounts (user_id, name, type, initial_balance, include_in_total)
        VALUES ($1, $2, $3, $4::numeric, $5) RETURNING id
      `, [userId, input.name, input.type, input.initialBalance, input.includeInTotal]).catch(constraint);
      return findOne(userId, row.id);
    },

    async update(userId: string, id: string, patch: Partial<AccountInput>) {
      const { rowCount } = await pool.query(`
        UPDATE accounts SET
          name = COALESCE($3, name),
          type = COALESCE($4, type),
          initial_balance = COALESCE($5::numeric, initial_balance),
          include_in_total = COALESCE($6, include_in_total)
        WHERE user_id = $1 AND id = $2
      `, [userId, id, patch.name ?? null, patch.type ?? null, patch.initialBalance ?? null, patch.includeInTotal ?? null]).catch(constraint);
      if (!rowCount) notFound("Conta não encontrada.");
      return findOne(userId, id);
    },

    async remove(userId: string, id: string) {
      const { rowCount } = await pool.query(
        "DELETE FROM accounts WHERE user_id = $1 AND id = $2",
        [userId, id],
      ).catch(constraint);
      if (!rowCount) notFound("Conta não encontrada.");
    },
  };
}
