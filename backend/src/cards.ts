import type { Pool } from "pg";
import { conflict, invalid, notFound } from "./http.js";
import { listPayments, listTransactions } from "./transactions.js";
import {
  type Fields, parseDate, parseId, parseMonth, parsePatch, parsePositiveAmount, parseRequiredText,
} from "./validation.js";

interface CardInput {
  name: string;
  limit: string;
  closingDay: number;
  dueDay: number;
}

interface PaymentInput {
  accountId: string;
  invoiceMonth: string;
  amount: string;
  date: string;
}

function parseDay(value: unknown, label: string) {
  const day = typeof value === "string" && /^\d{1,2}$/.test(value.trim()) ? Number(value) : value;
  if (!Number.isInteger(day) || (day as number) < 1 || (day as number) > 31) {
    invalid(`Informe o dia de ${label} entre 1 e 31.`);
  }
  return day as number;
}

const parsers = {
  name: (value: unknown) => parseRequiredText(value, "O nome", 60),
  limit: parsePositiveAmount,
  closingDay: (value: unknown) => parseDay(value, "fechamento"),
  dueDay: (value: unknown) => parseDay(value, "vencimento"),
};

export function parseNewCard(body: Fields): CardInput {
  return {
    name: parsers.name(body.name),
    limit: parsers.limit(body.limit),
    closingDay: parsers.closingDay(body.closingDay),
    dueDay: parsers.dueDay(body.dueDay),
  };
}

export function parseCardPatch(body: Fields) {
  return parsePatch<CardInput>(body, parsers);
}

export function parseNewPayment(body: Fields): PaymentInput {
  const invoiceMonth = parseMonth(body.invoiceMonth);
  if (!invoiceMonth) invalid("Informe a fatura no formato AAAA-MM.");
  return {
    accountId: parseId(body.accountId, "Escolha a conta que paga a fatura."),
    invoiceMonth,
    amount: parsePositiveAmount(body.amount),
    date: parseDate(body.date),
  };
}

function constraint(error: unknown): never {
  const code = (error as { code?: string }).code;
  if (code === "23505") conflict("Já existe um cartão com este nome.");
  if (code === "23503") conflict("Este cartão tem compras, pagamentos ou recorrências. Exclua-os antes de excluir o cartão.");
  throw error;
}

/**
 * Cartão com o total em aberto (compras − pagamentos, de todas as faturas), o limite disponível
 * e a fatura atual: a que recebe as compras de hoje. $2 é o fuso horário.
 */
const cardSelect = `
  WITH today AS (SELECT (CURRENT_TIMESTAMP AT TIME ZONE $2)::date AS day)
  SELECT k.id, k.name, k.limit_amount::text AS "limit",
         k.closing_day AS "closingDay", k.due_day AS "dueDay",
         (purchases.total - paid.total)::text AS used,
         (k.limit_amount - purchases.total + paid.total)::text AS available,
         card_invoice_month(k.closing_day, k.due_day, today.day) AS "currentInvoice",
         (purchases.current - paid.current)::text AS "currentInvoiceTotal",
         purchases.count AS "transactionCount"
  FROM credit_cards k
  CROSS JOIN today
  CROSS JOIN LATERAL (
    SELECT COALESCE(sum(amount), 0.00) AS total,
           COALESCE(sum(amount) FILTER (
             WHERE invoice_month = card_invoice_month(k.closing_day, k.due_day, today.day)
           ), 0.00) AS current,
           count(*)::int AS count
    FROM transactions WHERE (user_id, card_id) = (k.user_id, k.id)
  ) purchases
  CROSS JOIN LATERAL (
    SELECT COALESCE(sum(amount), 0.00) AS total,
           COALESCE(sum(amount) FILTER (
             WHERE invoice_month = card_invoice_month(k.closing_day, k.due_day, today.day)
           ), 0.00) AS current
    FROM card_payments WHERE (user_id, card_id) = (k.user_id, k.id)
  ) paid
`;

export function createCards(pool: Pool, timeZone: string) {
  async function findOne(userId: string, id: string) {
    const { rows: [row] } = await pool.query(
      `${cardSelect} WHERE k.user_id = $1 AND k.id = $3`,
      [userId, timeZone, id],
    );
    if (!row) notFound("Cartão não encontrado.");
    return row as CardInput & { id: string; currentInvoice: string };
  }

  return {
    async list(userId: string) {
      const { rows } = await pool.query(
        `${cardSelect} WHERE k.user_id = $1 ORDER BY lower(k.name), k.id`,
        [userId, timeZone],
      );
      return rows;
    },

    async create(userId: string, input: CardInput) {
      const { rows: [row] } = await pool.query<{ id: string }>(`
        INSERT INTO credit_cards (user_id, name, limit_amount, closing_day, due_day)
        VALUES ($1, $2, $3::numeric, $4, $5) RETURNING id
      `, [userId, input.name, input.limit, input.closingDay, input.dueDay]).catch(constraint);
      return findOne(userId, row.id);
    },

    /** Mudar os dias vale para compras novas; as já lançadas ficam na fatura em que caíram. */
    async update(userId: string, id: string, patch: Partial<CardInput>) {
      const { rowCount } = await pool.query(`
        UPDATE credit_cards SET
          name = COALESCE($3, name),
          limit_amount = COALESCE($4::numeric, limit_amount),
          closing_day = COALESCE($5, closing_day),
          due_day = COALESCE($6, due_day)
        WHERE user_id = $1 AND id = $2
      `, [
        userId, id, patch.name ?? null, patch.limit ?? null, patch.closingDay ?? null, patch.dueDay ?? null,
      ]).catch(constraint);
      if (!rowCount) notFound("Cartão não encontrado.");
      return findOne(userId, id);
    },

    async remove(userId: string, id: string) {
      const { rowCount } = await pool.query(
        "DELETE FROM credit_cards WHERE user_id = $1 AND id = $2",
        [userId, id],
      ).catch(constraint);
      if (!rowCount) notFound("Cartão não encontrado.");
    },

    /**
     * Fatura identificada pelo mês do vencimento (padrão: a fatura atual), com datas de fechamento
     * e vencimento, compras, pagamentos e situação.
     */
    async invoice(userId: string, id: string, month: string | null) {
      const card = await findOne(userId, id);
      const monthKey = month ?? card.currentInvoice;
      const { rows: [dates] } = await pool.query<{
        closingDate: string; dueDate: string; today: string;
      }>(`
        WITH k AS (
          SELECT closing_day, due_day, to_date($3, 'YYYY-MM') AS due_month,
                 to_date($3, 'YYYY-MM')
                   - CASE WHEN due_day <= closing_day THEN interval '1 month' ELSE interval '0' END
                   AS closing_month
          FROM credit_cards WHERE user_id = $1 AND id = $2
        )
        SELECT to_char(closing_month + make_interval(days => least(
                         closing_day, extract(day FROM closing_month + interval '1 month - 1 day')::int) - 1),
                       'YYYY-MM-DD') AS "closingDate",
               to_char(due_month + make_interval(days => least(
                         due_day, extract(day FROM due_month + interval '1 month - 1 day')::int) - 1),
                       'YYYY-MM-DD') AS "dueDate",
               to_char(CURRENT_TIMESTAMP AT TIME ZONE $4, 'YYYY-MM-DD') AS today
        FROM k
      `, [userId, id, monthKey, timeZone]);
      const [transactions, payments] = await Promise.all([
        listTransactions(pool, "t.card_id = $2 AND t.invoice_month = $3", [userId, id, monthKey]),
        listPayments(pool, "p.card_id = $2 AND p.invoice_month = $3", [userId, id, monthKey]),
      ]);
      const cents = (rows: { amount: string }[]) =>
        rows.reduce((total, { amount }) => total + Math.round(Number(amount) * 100), 0);
      const total = cents(transactions);
      const paid = cents(payments);
      const status = dates.today <= dates.closingDate
        ? "open"
        : total - paid <= 0
          ? "paid"
          : dates.today > dates.dueDate ? "overdue" : "closed";
      return {
        card,
        monthKey,
        closingDate: dates.closingDate,
        dueDate: dates.dueDate,
        status,
        total: (total / 100).toFixed(2),
        paid: (paid / 100).toFixed(2),
        remaining: ((total - paid) / 100).toFixed(2),
        transactions,
        payments,
      };
    },

    async pay(userId: string, id: string, input: PaymentInput) {
      await findOne(userId, id);
      const { rowCount } = await pool.query(
        "SELECT 1 FROM accounts WHERE user_id = $1 AND id = $2",
        [userId, input.accountId],
      );
      if (!rowCount) invalid("Escolha a conta que paga a fatura.");
      const { rows: [row] } = await pool.query<{ id: string }>(`
        INSERT INTO card_payments (user_id, card_id, account_id, invoice_month, amount, date)
        VALUES ($1, $2, $3, $4, $5::numeric, $6::date) RETURNING id
      `, [userId, id, input.accountId, input.invoiceMonth, input.amount, input.date]);
      const [payment] = await listPayments(pool, "p.id = $2", [userId, row.id]);
      return payment;
    },

    async removePayment(userId: string, cardId: string, paymentId: string) {
      const { rowCount } = await pool.query(
        "DELETE FROM card_payments WHERE user_id = $1 AND card_id = $2 AND id = $3",
        [userId, cardId, paymentId],
      );
      if (!rowCount) notFound("Pagamento não encontrado.");
    },
  };
}
