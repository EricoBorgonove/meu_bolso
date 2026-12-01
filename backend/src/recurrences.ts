import type { Pool } from "pg";
import { invalid, notFound } from "./http.js";
import { checkReferences, transactionParsers } from "./transactions.js";
import { type Fields, isId, parseDate, parseOptionalText, parsePatch } from "./validation.js";

export const frequencies = ["weekly", "monthly", "yearly"] as const;
type Frequency = (typeof frequencies)[number];

interface RecurrenceInput {
  type: "income" | "expense";
  amount: string;
  accountId: string | null;
  cardId: string | null;
  categoryId: string;
  description: string | null;
  frequency: Frequency;
  startDate: string;
  endDate: string | null;
  /** Pix recorrente: sai de (ou entra em) uma conta, com favorecido e chave opcional. */
  method: "pix" | null;
  pixRecipient: string | null;
  pixKey: string | null;
}

/**
 * Normaliza e valida uma chave Pix: CPF (11 dígitos), CNPJ (14), e-mail, celular com +55
 * ou chave aleatória. Vazio vira null.
 */
export function parsePixKey(value: unknown) {
  const text = parseOptionalText(value, "A chave Pix", 140);
  if (text === null) return null;
  if (isId(text as unknown)) return text.toLowerCase();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) && text.length <= 77) return text.toLowerCase();
  const digits = text.replace(/\D/g, "");
  if (text.startsWith("+")) {
    if (/^55\d{10,11}$/.test(digits)) return `+${digits}`;
  } else if (/^[\d.\-/\s]+$/.test(text) && (digits.length === 11 || digits.length === 14)) {
    return digits;
  }
  return invalid("Chave Pix inválida. Use CPF, CNPJ, e-mail, celular com +55 ou a chave aleatória.");
}

const parsePixRecipient = (value: unknown) => parseOptionalText(value, "O favorecido", 80);

function parseFrequency(value: unknown) {
  if (!frequencies.includes(value as Frequency)) invalid("Escolha a frequência: semanal, mensal ou anual.");
  return value as Frequency;
}

function parseEndDate(value: unknown) {
  return value === undefined || value === null || value === "" ? null : parseDate(value);
}

export function parseNewRecurrence(body: Fields): RecurrenceInput {
  const input = {
    type: transactionParsers.type(body.type),
    amount: transactionParsers.amount(body.amount),
    accountId: transactionParsers.accountId(body.accountId),
    cardId: transactionParsers.cardId(body.cardId),
    categoryId: transactionParsers.categoryId(body.categoryId),
    description: transactionParsers.description(body.description),
    frequency: parseFrequency(body.frequency),
    startDate: parseDate(body.startDate),
    endDate: parseEndDate(body.endDate),
    method: transactionParsers.method(body.method),
    pixRecipient: parsePixRecipient(body.pixRecipient),
    pixKey: parsePixKey(body.pixKey),
  };
  if (input.endDate && input.endDate < input.startDate) invalid("A data final deve ser depois do início.");
  checkPix(input);
  return input;
}

function checkPix(input: Pick<RecurrenceInput, "method" | "pixRecipient" | "pixKey">) {
  if (input.method === "pix" && !input.pixRecipient) invalid("Informe o favorecido do Pix.");
  if (input.method !== "pix" && (input.pixRecipient || input.pixKey)) {
    invalid("Favorecido e chave só valem para Pix recorrente.");
  }
}

/** Tipo, frequência e início não mudam; as alterações valem para as próximas ocorrências. */
type RecurrencePatch = Pick<
  RecurrenceInput, "amount" | "accountId" | "cardId" | "categoryId" | "description" | "endDate" | "pixRecipient" | "pixKey"
>;

export function parseRecurrencePatch(body: Fields) {
  const patch = parsePatch<RecurrencePatch>(body, {
    amount: transactionParsers.amount,
    accountId: transactionParsers.accountId,
    cardId: transactionParsers.cardId,
    categoryId: transactionParsers.categoryId,
    description: transactionParsers.description,
    endDate: parseEndDate,
    pixRecipient: parsePixRecipient,
    pixKey: parsePixKey,
  });
  if ("accountId" in patch || "cardId" in patch) {
    patch.accountId ??= null;
    patch.cardId ??= null;
  }
  return patch;
}

/** nextDate é a próxima ocorrência ainda não lançada, ou null se a recorrência acabou. */
const recurrenceSelect = `
  SELECT r.id, r.type, r.amount::text AS amount, r.description, r.frequency,
         to_char(r.start_date, 'YYYY-MM-DD') AS "startDate", to_char(r.end_date, 'YYYY-MM-DD') AS "endDate",
         r.account_id AS "accountId", a.name AS "accountName", r.card_id AS "cardId", k.name AS "cardName",
         r.category_id AS "categoryId", c.name AS "categoryName", c.color AS "categoryColor",
         r.method, r.pix_recipient AS "pixRecipient", r.pix_key AS "pixKey",
         to_char(next.day, 'YYYY-MM-DD') AS "nextDate",
         (SELECT count(*)::int FROM transactions t WHERE (t.user_id, t.recurrence_id) = (r.user_id, r.id))
           AS "transactionCount"
  FROM recurrences r
  LEFT JOIN accounts a ON (a.user_id, a.id) = (r.user_id, r.account_id)
  LEFT JOIN credit_cards k ON (k.user_id, k.id) = (r.user_id, r.card_id)
  LEFT JOIN categories c ON (c.user_id, c.id) = (r.user_id, r.category_id)
  LEFT JOIN LATERAL (
    SELECT d.day FROM generate_series(0, 5000) AS n
    CROSS JOIN LATERAL (SELECT recurrence_date(r.start_date, r.frequency, n) AS day) d
    WHERE d.day > COALESCE(r.generated_until, r.start_date - 1)
    ORDER BY n LIMIT 1
  ) next ON r.end_date IS NULL OR next.day <= r.end_date
`;

export function createRecurrences(pool: Pool, timeZone: string) {
  async function findOne(userId: string, id: string) {
    const { rows: [row] } = await pool.query(`${recurrenceSelect} WHERE r.user_id = $1 AND r.id = $2`, [userId, id]);
    if (!row) notFound("Recorrência não encontrada.");
    return row as RecurrenceInput & { id: string };
  }

  /**
   * Lança as ocorrências que já chegaram (até hoje, no fuso do app) e ainda não foram lançadas.
   * O índice único por (recorrência, data) impede duplicatas em chamadas simultâneas.
   */
  async function materialize(userId: string) {
    await pool.query(`
      WITH today AS (SELECT (CURRENT_TIMESTAMP AT TIME ZONE $2)::date AS day),
      active AS (
        SELECT r.*, least(today.day, COALESCE(r.end_date, today.day)) AS until
        FROM recurrences r CROSS JOIN today
        WHERE r.user_id = $1 AND r.start_date <= today.day
          AND (r.generated_until IS NULL OR r.generated_until < least(today.day, COALESCE(r.end_date, today.day)))
      ),
      due AS (
        SELECT r.*, recurrence_date(r.start_date, r.frequency, n) AS occurrence
        FROM active r
        -- Limite de n com folga de uma ocorrência: o dia 31 vira 30 ou 28 em meses curtos,
        -- e a idade em meses arredonda para baixo. O filtro por "until" descarta o excesso.
        CROSS JOIN LATERAL generate_series(0, CASE r.frequency
          WHEN 'weekly' THEN (r.until - r.start_date) / 7
          WHEN 'monthly' THEN (extract(year FROM age(r.until, r.start_date)) * 12
                               + extract(month FROM age(r.until, r.start_date)))::int + 1
          ELSE extract(year FROM age(r.until, r.start_date))::int + 1
        END) AS n
      ),
      inserted AS (
        INSERT INTO transactions (
          user_id, account_id, card_id, invoice_month, category_id, amount, description, date, type,
          recurrence_id, recurrence_date, method
        )
        SELECT d.user_id, d.account_id, d.card_id,
               (SELECT card_invoice_month(k.closing_day, k.due_day, d.occurrence)
                FROM credit_cards k WHERE k.user_id = d.user_id AND k.id = d.card_id),
               d.category_id, d.amount,
               COALESCE(d.description, CASE WHEN d.method = 'pix' THEN
                 CASE d.type WHEN 'income' THEN 'Pix de ' ELSE 'Pix para ' END || d.pix_recipient
               END),
               d.occurrence, d.type, d.id, d.occurrence, d.method
        FROM due d
        WHERE d.occurrence <= d.until AND d.occurrence > COALESCE(d.generated_until, d.start_date - 1)
        ON CONFLICT DO NOTHING
        RETURNING 1
      )
      UPDATE recurrences r SET generated_until = greatest(r.generated_until, a.until)
      FROM active a WHERE r.id = a.id
    `, [userId, timeZone]);
  }

  return {
    materialize,

    async list(userId: string) {
      const { rows } = await pool.query(
        `${recurrenceSelect} WHERE r.user_id = $1 ORDER BY next.day NULLS LAST, lower(r.description), r.id`,
        [userId],
      );
      return rows;
    },

    async create(userId: string, input: RecurrenceInput) {
      await checkReferences(pool, userId, input);
      const { rows: [row] } = await pool.query<{ id: string }>(`
        INSERT INTO recurrences (
          user_id, type, amount, account_id, card_id, category_id, description, frequency, start_date, end_date,
          method, pix_recipient, pix_key
        ) VALUES ($1, $2, $3::numeric, $4, $5, $6, $7, $8, $9::date, $10::date, $11, $12, $13)
        RETURNING id
      `, [
        userId, input.type, input.amount, input.accountId, input.cardId, input.categoryId, input.description,
        input.frequency, input.startDate, input.endDate, input.method, input.pixRecipient, input.pixKey,
      ]);
      await materialize(userId);
      return findOne(userId, row.id);
    },

    async update(userId: string, id: string, patch: ReturnType<typeof parseRecurrencePatch>) {
      const next = { ...(await findOne(userId, id)), ...patch };
      await checkReferences(pool, userId, next);
      if (next.endDate && next.endDate < next.startDate) invalid("A data final deve ser depois do início.");
      checkPix(next);
      await pool.query(`
        UPDATE recurrences SET
          amount = $3::numeric, account_id = $4, card_id = $5, category_id = $6, description = $7,
          end_date = $8::date, pix_recipient = $9, pix_key = $10
        WHERE user_id = $1 AND id = $2
      `, [
        userId, id, next.amount, next.accountId, next.cardId, next.categoryId, next.description, next.endDate,
        next.pixRecipient, next.pixKey,
      ]);
      await materialize(userId);
      return findOne(userId, id);
    },

    /** Encerra a recorrência; os lançamentos já gerados continuam. */
    async remove(userId: string, id: string) {
      const { rowCount } = await pool.query("DELETE FROM recurrences WHERE user_id = $1 AND id = $2", [userId, id]);
      if (!rowCount) notFound("Recorrência não encontrada.");
    },
  };
}
