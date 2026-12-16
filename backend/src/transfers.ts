import type { Pool } from "pg";
import { invalid, notFound } from "./http.js";
import { type Fields, parseDate, parseId, parseOptionalText, parsePositiveAmount } from "./validation.js";

export interface TransferInput {
  fromAccountId: string;
  toAccountId: string;
  amount: string;
  date: string;
  description: string | null;
}

/** Transferência completa (criar ou editar): origem, destino, valor, data e descrição opcional. */
export function parseTransfer(body: Fields): TransferInput {
  const input = {
    fromAccountId: parseId(body.fromAccountId, "Escolha a conta de origem."),
    toAccountId: parseId(body.toAccountId, "Escolha a conta de destino."),
    amount: parsePositiveAmount(body.amount),
    date: parseDate(body.date),
    description: parseOptionalText(body.description, "A descrição", 120),
  };
  if (input.fromAccountId === input.toAccountId) invalid("Escolha contas diferentes para a origem e o destino.");
  return input;
}

const columns = `
  t.id, to_char(t.date, 'YYYY-MM-DD') AS date, t.amount::text AS amount, t.description,
  t.from_account_id AS "fromAccountId", f.name AS "fromAccountName",
  t.to_account_id AS "toAccountId", d.name AS "toAccountName"
`;
const joins = `
  FROM transfers t
  JOIN accounts f ON (f.user_id, f.id) = (t.user_id, t.from_account_id)
  JOIN accounts d ON (d.user_id, d.id) = (t.user_id, t.to_account_id)
`;
const order = "ORDER BY t.date DESC, t.created_at DESC, t.id DESC";

/** Transferências do usuário ($1) que atendem a "where". */
export async function listTransfers(pool: Pool, where: string, params: unknown[]) {
  const { rows } = await pool.query(`SELECT ${columns} ${joins} WHERE t.user_id = $1 AND ${where} ${order}`, params);
  return rows;
}

export function createTransfers(pool: Pool) {
  async function findOne(userId: string, id: string) {
    const [row] = await listTransfers(pool, "t.id = $2", [userId, id]);
    return row ?? notFound("Transferência não encontrada.");
  }

  /** As duas contas precisam ser do usuário. */
  async function checkAccounts(userId: string, input: TransferInput) {
    const { rows: [check] } = await pool.query<{ count: number }>(
      "SELECT count(*)::int AS count FROM accounts WHERE user_id = $1 AND id IN ($2, $3)",
      [userId, input.fromAccountId, input.toAccountId],
    );
    if (check.count !== 2) invalid("Escolha duas contas suas.");
  }

  return {
    /** As mais recentes, opcionalmente só as que saem ou entram numa conta. */
    async recent(userId: string, accountId: string | null, limit = 20) {
      const { rows } = await pool.query(`
        SELECT ${columns} ${joins}
        WHERE t.user_id = $1 AND ($2::uuid IS NULL OR $2 IN (t.from_account_id, t.to_account_id))
        ${order} LIMIT $3
      `, [userId, accountId, limit]);
      return rows;
    },

    async create(userId: string, input: TransferInput) {
      await checkAccounts(userId, input);
      const { rows: [row] } = await pool.query<{ id: string }>(`
        INSERT INTO transfers (user_id, from_account_id, to_account_id, amount, date, description)
        VALUES ($1, $2, $3, $4::numeric, $5::date, $6) RETURNING id
      `, [userId, input.fromAccountId, input.toAccountId, input.amount, input.date, input.description]);
      return findOne(userId, row.id);
    },

    async update(userId: string, id: string, input: TransferInput) {
      await checkAccounts(userId, input);
      const { rowCount } = await pool.query(`
        UPDATE transfers SET from_account_id = $3, to_account_id = $4, amount = $5::numeric, date = $6::date,
                             description = $7
        WHERE user_id = $1 AND id = $2
      `, [userId, id, input.fromAccountId, input.toAccountId, input.amount, input.date, input.description]);
      if (!rowCount) notFound("Transferência não encontrada.");
      return findOne(userId, id);
    },

    async remove(userId: string, id: string) {
      const { rowCount } = await pool.query("DELETE FROM transfers WHERE user_id = $1 AND id = $2", [userId, id]);
      if (!rowCount) notFound("Transferência não encontrada.");
    },
  };
}
