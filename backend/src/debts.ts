import type { Pool, PoolClient } from "pg";
import { conflict, invalid, notFound } from "./http.js";
import {
  type Fields, parseDate, parseOptionalId, parseOptionalText, parsePositiveAmount, parseRequiredText,
} from "./validation.js";

export interface DebtInput {
  name: string;
  creditor: string | null;
  amount: string;
  startDate: string;
}

export interface DebtPaymentInput {
  amount: string;
  date: string;
  accountId: string | null;
}

/** Dívida completa (criar ou editar): nome, credor opcional, valor total e início. */
export function parseDebt(body: Fields): DebtInput {
  return {
    name: parseRequiredText(body.name, "O nome", 60),
    creditor: parseOptionalText(body.creditor, "O credor", 60),
    amount: parsePositiveAmount(body.amount),
    startDate: parseDate(body.startDate),
  };
}

/** Pagamento: valor, data e, opcionalmente, a conta de onde o dinheiro saiu. */
export function parseDebtPayment(body: Fields): DebtPaymentInput {
  return {
    amount: parsePositiveAmount(body.amount),
    date: parseDate(body.date),
    accountId: parseOptionalId(body.accountId, "Escolha uma conta."),
  };
}

function constraint(error: unknown): never {
  const code = (error as { code?: string }).code;
  if (code === "23505") conflict("Já existe uma dívida com este nome.");
  if (code === "23503") conflict("Esta dívida tem pagamentos. Exclua os pagamentos antes de excluí-la.");
  throw error;
}

const paymentColumns = `
  p.id, p.debt_id AS "debtId", d.name AS "debtName", to_char(p.date, 'YYYY-MM-DD') AS date,
  p.amount::text AS amount, p.account_id AS "accountId", a.name AS "accountName"
`;
const paymentJoins = `
  FROM debt_payments p
  JOIN debts d ON (d.user_id, d.id) = (p.user_id, p.debt_id)
  LEFT JOIN accounts a ON (a.user_id, a.id) = (p.user_id, p.account_id)
`;

/** Pagamentos de dívida do usuário ($1) que atendem a "where", do mais recente ao mais antigo. */
export async function listDebtPayments(pool: Pool, where: string, params: unknown[]) {
  const { rows } = await pool.query(`
    SELECT ${paymentColumns} ${paymentJoins}
    WHERE p.user_id = $1 AND ${where}
    ORDER BY p.date DESC, p.created_at DESC, p.id DESC
  `, params);
  return rows;
}

const debtSelect = `
  SELECT d.id, d.name, d.creditor, d.amount::text AS amount, to_char(d.start_date, 'YYYY-MM-DD') AS "startDate",
         paid.total::text AS paid, (d.amount - paid.total)::text AS remaining, paid.count AS "paymentCount"
  FROM debts d
  CROSS JOIN LATERAL (
    SELECT COALESCE(sum(amount), 0.00) AS total, count(*)::int AS count
    FROM debt_payments WHERE (user_id, debt_id) = (d.user_id, d.id)
  ) paid
`;

export function createDebts(pool: Pool) {
  async function findOne(userId: string, id: string) {
    const { rows: [row] } = await pool.query(`${debtSelect} WHERE d.user_id = $1 AND d.id = $2`, [userId, id]);
    return row ?? notFound("Dívida não encontrada.");
  }

  /** Trava a dívida até o fim da transação e devolve o total já pago. */
  async function lockPaid(client: PoolClient, userId: string, id: string) {
    const { rows: [debt] } = await client.query<{ amount: string }>(
      "SELECT amount::text FROM debts WHERE user_id = $1 AND id = $2 FOR UPDATE",
      [userId, id],
    );
    if (!debt) notFound("Dívida não encontrada.");
    const { rows: [paid] } = await client.query<{ total: string }>(
      "SELECT COALESCE(sum(amount), 0.00)::text AS total FROM debt_payments WHERE user_id = $1 AND debt_id = $2",
      [userId, id],
    );
    return { amount: Number(debt.amount), paid: Number(paid.total) };
  }

  async function inTransaction<T>(work: (client: PoolClient) => Promise<T>) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await work(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  return {
    /** Dívidas com o que já foi pago e o que falta, as em aberto primeiro, e os pagamentos de cada uma. */
    async list(userId: string) {
      const [{ rows: debts }, payments] = await Promise.all([
        pool.query(`${debtSelect} WHERE d.user_id = $1
          ORDER BY (d.amount - paid.total) <= 0, lower(d.name), d.id`, [userId]),
        listDebtPayments(pool, "true", [userId]),
      ]);
      return debts.map((debt) => ({ ...debt, payments: payments.filter((payment) => payment.debtId === debt.id) }));
    },

    async create(userId: string, input: DebtInput) {
      const { rows: [row] } = await pool.query<{ id: string }>(`
        INSERT INTO debts (user_id, name, creditor, amount, start_date)
        VALUES ($1, $2, $3, $4::numeric, $5::date) RETURNING id
      `, [userId, input.name, input.creditor, input.amount, input.startDate]).catch(constraint);
      return findOne(userId, row.id);
    },

    async update(userId: string, id: string, input: DebtInput) {
      await inTransaction(async (client) => {
        const { paid } = await lockPaid(client, userId, id);
        if (Number(input.amount) < paid) invalid("O valor total não pode ser menor que o que já foi pago.");
        await client.query(`
          UPDATE debts SET name = $3, creditor = $4, amount = $5::numeric, start_date = $6::date
          WHERE user_id = $1 AND id = $2
        `, [userId, id, input.name, input.creditor, input.amount, input.startDate]).catch(constraint);
      });
      return findOne(userId, id);
    },

    async remove(userId: string, id: string) {
      const { rowCount } = await pool.query("DELETE FROM debts WHERE user_id = $1 AND id = $2", [userId, id])
        .catch(constraint);
      if (!rowCount) notFound("Dívida não encontrada.");
    },

    async pay(userId: string, id: string, input: DebtPaymentInput) {
      const paymentId = await inTransaction(async (client) => {
        const { amount, paid } = await lockPaid(client, userId, id);
        if (Math.round((paid + Number(input.amount)) * 100) > Math.round(amount * 100)) {
          invalid("O pagamento passa do que falta pagar. Se a dívida cresceu com juros, edite o valor total antes.");
        }
        if (input.accountId) {
          const { rowCount } = await client.query(
            "SELECT 1 FROM accounts WHERE user_id = $1 AND id = $2",
            [userId, input.accountId],
          );
          if (!rowCount) invalid("Escolha uma conta sua.");
        }
        const { rows: [row] } = await client.query<{ id: string }>(`
          INSERT INTO debt_payments (user_id, debt_id, account_id, amount, date)
          VALUES ($1, $2, $3, $4::numeric, $5::date) RETURNING id
        `, [userId, id, input.accountId, input.amount, input.date]);
        return row.id;
      });
      const [payment] = await listDebtPayments(pool, "p.id = $2", [userId, paymentId]);
      return payment;
    },

    async removePayment(userId: string, debtId: string, paymentId: string) {
      const { rowCount } = await pool.query(
        "DELETE FROM debt_payments WHERE user_id = $1 AND debt_id = $2 AND id = $3",
        [userId, debtId, paymentId],
      );
      if (!rowCount) notFound("Pagamento não encontrado.");
    },
  };
}
