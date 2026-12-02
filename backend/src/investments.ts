import type { Pool, PoolClient } from "pg";
import { conflict, invalid, notFound } from "./http.js";
import {
  type Fields, parseDate, parseOptionalId, parseOptionalText, parsePatch, parsePositiveAmount, parseRequiredText,
} from "./validation.js";

/** Ativos acompanhados por quantidade e cotação; os demais são acompanhados pelo valor. */
export const quotedKinds = ["stock", "fii", "etf", "bdr", "crypto"] as const;
export const assetKinds = [...quotedKinds, "fixed_income", "fund", "pension", "other"] as const;
type AssetKind = (typeof assetKinds)[number];
const movementTypes = ["buy", "sell", "income", "gain", "loss"] as const;
type MovementType = (typeof movementTypes)[number];

const isQuoted = (kind: string) => (quotedKinds as readonly string[]).includes(kind);

interface AccountInput {
  name: string;
  institution: string | null;
}

interface AssetInput {
  name: string;
  kind: AssetKind;
  price: string | null;
}

interface MovementInput {
  type: MovementType;
  date: string;
  quantity: string | null;
  unitPrice: string | null;
  fees: string;
  amount: string | null;
  cashAccountId: string | null;
  note: string | null;
}

/** Número decimal positivo em texto, como "10" ou "12.34567890". */
function parseDecimal(value: unknown, message: string, integers: number, decimals = 8) {
  const text = typeof value === "number" ? String(value) : value;
  const pattern = new RegExp(`^\\d{1,${integers}}(\\.\\d{1,${decimals}})?$`);
  if (typeof text !== "string" || !pattern.test(text.trim()) || Number(text) <= 0) invalid(message);
  return text.trim();
}

const parsePrice = (value: unknown) => (value === undefined || value === null || value === ""
  ? null
  : parseDecimal(value, "Informe uma cotação maior que zero, com até 8 casas decimais.", 12));

const accountParsers = {
  name: (value: unknown) => parseRequiredText(value, "O nome", 60),
  institution: (value: unknown) => parseOptionalText(value, "A instituição", 60),
};

const assetParsers = {
  name: (value: unknown) => parseRequiredText(value, "O nome ou código do ativo", 60),
  kind: (value: unknown) => {
    if (!(assetKinds as readonly string[]).includes(value as string)) invalid("Escolha o tipo do ativo.");
    return value as AssetKind;
  },
  price: parsePrice,
};

export function parseNewInvestmentAccount(body: Fields): AccountInput {
  return { name: accountParsers.name(body.name), institution: accountParsers.institution(body.institution) };
}

export function parseInvestmentAccountPatch(body: Fields) {
  return parsePatch<AccountInput>(body, accountParsers);
}

export function parseNewAsset(body: Fields): AssetInput {
  return {
    name: assetParsers.name(body.name),
    kind: assetParsers.kind(body.kind),
    price: assetParsers.price(body.price),
  };
}

export function parseAssetPatch(body: Fields) {
  return parsePatch<AssetInput>(body, assetParsers);
}

/**
 * Movimentação de um ativo. Em ativos com cotação, compra e venda levam quantidade e preço, e o
 * total é calculado (com as taxas). Nos demais, informa-se o valor. Ganho e perda manuais só
 * existem em ativos por valor: nos com cotação, eles vêm da variação do preço.
 */
export function parseMovement(body: Fields, kind: string): MovementInput {
  const type = body.type as MovementType;
  if (!movementTypes.includes(type)) invalid("Escolha o tipo da movimentação.");
  const trade = isQuoted(kind) && (type === "buy" || type === "sell");
  if (isQuoted(kind) && (type === "gain" || type === "loss")) {
    invalid("Em ações, FIIs e outros ativos com cotação, o ganho e a perda vêm da cotação. Atualize a cotação.");
  }
  const cashAccountId = parseOptionalId(body.cashAccountId, "Escolha uma conta válida.");
  if (cashAccountId && (type === "gain" || type === "loss")) {
    invalid("Rendimentos e perdas não movimentam dinheiro de uma conta.");
  }
  const fees = body.fees === undefined || body.fees === null || body.fees === "" ? "0" : String(body.fees);
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(fees)) invalid("Informe as taxas com até duas casas decimais.");
  return {
    type,
    date: parseDate(body.date),
    quantity: trade ? parseDecimal(body.quantity, "Informe a quantidade, maior que zero.", 16) : null,
    unitPrice: trade ? parseDecimal(body.unitPrice, "Informe o preço unitário, maior que zero.", 12) : null,
    fees: trade ? fees : "0",
    amount: trade ? null : parsePositiveAmount(body.amount),
    cashAccountId,
    note: parseOptionalText(body.note, "A observação", 200),
  };
}

/**
 * Métricas de cada ativo, a partir das movimentações:
 * - quantity: compras − vendas (ativos com cotação);
 * - value: quantidade × cotação, ou aportes − resgates + rendimentos − perdas;
 * - result: valor + resgates + proventos − aportes (ganho total, realizado ou não).
 * $1 é o usuário; o filtro extra vem em `where`.
 */
function assetMetrics(where: string) {
  return `
    SELECT v.*, v.value + v.withdrawn + v.income - v.contributed AS result FROM (
    SELECT a.id, a.investment_account_id AS account_id, a.name, a.kind, a.price::text AS price,
           to_char(a.price_date, 'YYYY-MM-DD') AS price_date,
           m.quantity, m.contributed, m.withdrawn, m.income, m.movement_count,
           CASE WHEN a.kind IN (${quotedKinds.map((kind) => `'${kind}'`).join(", ")})
             THEN round(m.quantity * COALESCE(a.price, 0), 2)
             ELSE m.contributed - m.withdrawn + m.gains - m.losses
           END AS value
    FROM investment_assets a
    CROSS JOIN LATERAL (
      SELECT COALESCE(sum(CASE type WHEN 'buy' THEN quantity WHEN 'sell' THEN -quantity END), 0) AS quantity,
             COALESCE(sum(amount) FILTER (WHERE type = 'buy'), 0) AS contributed,
             COALESCE(sum(amount) FILTER (WHERE type = 'sell'), 0) AS withdrawn,
             COALESCE(sum(amount) FILTER (WHERE type = 'income'), 0) AS income,
             COALESCE(sum(amount) FILTER (WHERE type = 'gain'), 0) AS gains,
             COALESCE(sum(amount) FILTER (WHERE type = 'loss'), 0) AS losses,
             count(*)::int AS movement_count
      FROM investment_movements WHERE (user_id, asset_id) = (a.user_id, a.id)
    ) m
    WHERE a.user_id = $1 ${where}
    ) v
  `;
}

/** Totais em texto: valor, aportes, resgates, proventos, investido líquido e resultado. */
const totalsJson = (alias: string) => `json_build_object(
  'value', COALESCE(sum(${alias}.value), 0)::numeric(14, 2)::text,
  'contributed', COALESCE(sum(${alias}.contributed), 0)::numeric(14, 2)::text,
  'withdrawn', COALESCE(sum(${alias}.withdrawn), 0)::numeric(14, 2)::text,
  'income', COALESCE(sum(${alias}.income), 0)::numeric(14, 2)::text,
  'invested', COALESCE(sum(${alias}.contributed - ${alias}.withdrawn), 0)::numeric(14, 2)::text,
  'result', COALESCE(sum(${alias}.result), 0)::numeric(14, 2)::text
)`;

/** Remove zeros à direita de um decimal em texto: "10.50000000" → "10.5". */
const trim = (value: string | null) => (value === null ? null : value.includes(".") ? value.replace(/\.?0+$/, "") : value);

interface MovementRow {
  assetId: string;
  type: MovementType;
  quantity: string | null;
  amount: string;
}

/** Preço médio de compra (com taxas), pela média móvel: vendas não alteram o preço médio. */
function averagePrices(movements: MovementRow[]) {
  const positions = new Map<string, { quantity: number; cost: number }>();
  for (const movement of movements) {
    if (!movement.quantity) continue;
    const position = positions.get(movement.assetId) ?? { quantity: 0, cost: 0 };
    const quantity = Number(movement.quantity);
    if (movement.type === "buy") {
      position.cost += Number(movement.amount);
      position.quantity += quantity;
    } else if (movement.type === "sell" && position.quantity > 0) {
      position.cost -= (position.cost / position.quantity) * quantity;
      position.quantity -= quantity;
    }
    positions.set(movement.assetId, position);
  }
  return new Map([...positions].map(([id, { quantity, cost }]) => [
    id, quantity > 1e-9 ? (cost / quantity).toFixed(cost / quantity < 1 ? 8 : 2) : null,
  ]));
}

function accountConstraint(error: unknown): never {
  const code = (error as { code?: string }).code;
  if (code === "23505") conflict("Já existe uma conta de investimento com este nome.");
  if (code === "23503") conflict("Esta conta tem ativos. Exclua os ativos antes de excluir a conta.");
  throw error;
}

function assetConstraint(error: unknown): never {
  if ((error as { code?: string }).code === "23505") conflict("Já existe um ativo com este nome nesta conta.");
  throw error;
}

export function createInvestments(pool: Pool) {
  async function findAccount(userId: string, id: string) {
    const { rows: [row] } = await pool.query(
      "SELECT id, name, institution FROM investment_accounts WHERE user_id = $1 AND id = $2",
      [userId, id],
    );
    if (!row) notFound("Conta de investimento não encontrada.");
    return row as { id: string; name: string; institution: string | null };
  }

  async function findAsset(db: Pool | PoolClient, userId: string, id: string, lock = false) {
    const { rows: [row] } = await db.query<{ id: string; kind: string; account_id: string }>(
      `SELECT id, kind, investment_account_id AS account_id FROM investment_assets
       WHERE user_id = $1 AND id = $2 ${lock ? "FOR UPDATE" : ""}`,
      [userId, id],
    );
    if (!row) notFound("Ativo não encontrado.");
    return row;
  }

  /** Recusa a operação se o ativo ficar com quantidade ou valor negativo. */
  async function assertPosition(client: PoolClient, userId: string, assetId: string, message: string) {
    const { rows: [row] } = await client.query<{ ok: boolean }>(
      `SELECT quantity >= 0 AND value >= 0 AS ok FROM (${assetMetrics("AND a.id = $2")}) x`,
      [userId, assetId],
    );
    if (!row?.ok) invalid(message);
  }

  /** Executa numa transação. */
  async function transaction<T>(work: (client: PoolClient) => Promise<T>) {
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

  async function detail(userId: string, id: string) {
    const account = await findAccount(userId, id);
    const [{ rows: assets }, { rows: [totals] }, { rows: movements }] = await Promise.all([
      pool.query(`
        SELECT id, name, kind, price, price_date, quantity::text,
               value::numeric(14, 2)::text AS value, contributed::numeric(14, 2)::text AS contributed,
               withdrawn::numeric(14, 2)::text AS withdrawn, income::numeric(14, 2)::text AS income,
               result::numeric(14, 2)::text AS result, movement_count
        FROM (${assetMetrics("AND a.investment_account_id = $2")}) x ORDER BY lower(name), id
      `, [userId, id]),
      pool.query(`SELECT ${totalsJson("x")} AS totals FROM (${assetMetrics("AND a.investment_account_id = $2")}) x`, [userId, id]),
      pool.query<MovementRow & Record<string, unknown>>(`
        SELECT m.id, m.asset_id AS "assetId", a.name AS "assetName", a.kind AS "assetKind", m.type,
               to_char(m.date, 'YYYY-MM-DD') AS date, m.quantity::text, m.unit_price::text AS "unitPrice",
               m.fees::text, m.amount::text, m.cash_account_id AS "cashAccountId", c.name AS "cashAccountName",
               m.note
        FROM investment_movements m
        JOIN investment_assets a ON (a.user_id, a.id) = (m.user_id, m.asset_id)
        LEFT JOIN accounts c ON (c.user_id, c.id) = (m.user_id, m.cash_account_id)
        WHERE m.user_id = $1 AND a.investment_account_id = $2
        ORDER BY m.date, m.created_at, m.id
      `, [userId, id]),
    ]);
    const averages = averagePrices(movements);
    return {
      account,
      totals: totals.totals,
      assets: assets.map((asset) => ({
        id: asset.id,
        name: asset.name,
        kind: asset.kind,
        quoted: isQuoted(asset.kind),
        quantity: isQuoted(asset.kind) ? trim(asset.quantity) : null,
        price: trim(asset.price),
        priceDate: asset.price_date,
        averagePrice: averages.get(asset.id) ?? null,
        value: asset.value,
        contributed: asset.contributed,
        withdrawn: asset.withdrawn,
        income: asset.income,
        result: asset.result,
        movementCount: asset.movement_count,
      })),
      movements: movements.reverse().map((movement) => ({
        ...movement,
        quantity: trim(movement.quantity as string | null),
        unitPrice: trim(movement.unitPrice as string | null),
      })),
    };
  }

  return {
    /** Resumo de todas as contas de investimento, com totais e a distribuição por tipo de ativo. */
    async summary(userId: string) {
      const { rows: [row] } = await pool.query(`
        WITH metrics AS (${assetMetrics("")})
        SELECT (SELECT ${totalsJson("metrics")} FROM metrics) AS totals,
               (SELECT COALESCE(json_agg(json_build_object(
                          'id', k.id, 'name', k.name, 'institution', k.institution,
                          'assetCount', (SELECT count(*)::int FROM metrics WHERE account_id = k.id),
                          'totals', (SELECT ${totalsJson("metrics")} FROM metrics WHERE account_id = k.id)
                        ) ORDER BY lower(k.name), k.id), '[]'::json)
                FROM investment_accounts k WHERE k.user_id = $1) AS accounts,
               (SELECT COALESCE(json_agg(json_build_object('kind', kind, 'value', value::numeric(14, 2)::text)
                          ORDER BY value DESC), '[]'::json)
                FROM (SELECT kind, sum(value) AS value FROM metrics GROUP BY kind HAVING sum(value) > 0) k) AS allocation
      `, [userId]);
      return row;
    },

    detail,

    async createAccount(userId: string, input: AccountInput) {
      const { rows: [row] } = await pool.query<{ id: string }>(
        "INSERT INTO investment_accounts (user_id, name, institution) VALUES ($1, $2, $3) RETURNING id",
        [userId, input.name, input.institution],
      ).catch(accountConstraint);
      return detail(userId, row.id);
    },

    async updateAccount(userId: string, id: string, patch: Partial<AccountInput>) {
      const { rowCount } = await pool.query(`
        UPDATE investment_accounts SET name = COALESCE($3, name),
          institution = CASE WHEN $4 THEN $5 ELSE institution END
        WHERE user_id = $1 AND id = $2
      `, [userId, id, patch.name ?? null, "institution" in patch, patch.institution ?? null]).catch(accountConstraint);
      if (!rowCount) notFound("Conta de investimento não encontrada.");
      return detail(userId, id);
    },

    async removeAccount(userId: string, id: string) {
      const { rowCount } = await pool.query(
        "DELETE FROM investment_accounts WHERE user_id = $1 AND id = $2",
        [userId, id],
      ).catch(accountConstraint);
      if (!rowCount) notFound("Conta de investimento não encontrada.");
    },

    async createAsset(userId: string, accountId: string, input: AssetInput) {
      await findAccount(userId, accountId);
      await pool.query(`
        INSERT INTO investment_assets (user_id, investment_account_id, name, kind, price, price_date)
        VALUES ($1, $2, $3, $4, $5::numeric, CASE WHEN $5::numeric IS NULL THEN NULL ELSE CURRENT_DATE END)
      `, [userId, accountId, input.name, input.kind, input.price]).catch(assetConstraint);
      return detail(userId, accountId);
    },

    /** Trocar entre ativo com cotação e por valor só é possível sem movimentações. */
    async updateAsset(userId: string, id: string, patch: Partial<AssetInput>) {
      const asset = await findAsset(pool, userId, id);
      if (patch.kind && isQuoted(patch.kind) !== isQuoted(asset.kind)) {
        const { rows: [{ count }] } = await pool.query<{ count: number }>(
          "SELECT count(*)::int AS count FROM investment_movements WHERE user_id = $1 AND asset_id = $2",
          [userId, id],
        );
        if (count) invalid("Este ativo tem movimentações; o tipo só pode mudar entre ativos do mesmo grupo.");
      }
      await pool.query(`
        UPDATE investment_assets SET name = COALESCE($3, name), kind = COALESCE($4, kind),
          price = COALESCE($5::numeric, price),
          price_date = CASE WHEN $5::numeric IS NULL THEN price_date ELSE CURRENT_DATE END
        WHERE user_id = $1 AND id = $2
      `, [userId, id, patch.name ?? null, patch.kind ?? null, patch.price ?? null]).catch(assetConstraint);
      return detail(userId, asset.account_id);
    },

    /** Exclui o ativo e as movimentações dele; o que entrou ou saiu das contas é desfeito. */
    async removeAsset(userId: string, id: string) {
      const { rowCount } = await pool.query(
        "DELETE FROM investment_assets WHERE user_id = $1 AND id = $2",
        [userId, id],
      );
      if (!rowCount) notFound("Ativo não encontrado.");
    },

    async addMovement(userId: string, assetId: string, body: Fields) {
      return transaction(async (client) => {
        const asset = await findAsset(client, userId, assetId, true);
        const input = parseMovement(body, asset.kind);
        if (input.cashAccountId) {
          const { rowCount } = await client.query(
            "SELECT 1 FROM accounts WHERE user_id = $1 AND id = $2",
            [userId, input.cashAccountId],
          );
          if (!rowCount) invalid("Escolha uma conta válida.");
        }
        await client.query(`
          INSERT INTO investment_movements
            (user_id, asset_id, type, date, quantity, unit_price, fees, amount, cash_account_id, note)
          VALUES ($1, $2, $3, $4::date, $5::numeric, $6::numeric, $7::numeric,
                  COALESCE($8::numeric,
                           round($5::numeric * $6::numeric, 2) + CASE $3 WHEN 'buy' THEN $7::numeric ELSE -$7::numeric END),
                  $9, $10)
        `, [
          userId, assetId, input.type, input.date, input.quantity, input.unitPrice, input.fees, input.amount,
          input.cashAccountId, input.note,
        ]).catch((error: { code?: string }) => {
          if (error.code === "23514") invalid("O total da operação deve ser maior que zero; confira as taxas.");
          throw error;
        });
        if (input.unitPrice) {
          // A cotação do ativo acompanha a negociação mais recente.
          await client.query(`
            UPDATE investment_assets SET price = $3::numeric, price_date = $4::date
            WHERE user_id = $1 AND id = $2 AND (price_date IS NULL OR price_date <= $4::date)
          `, [userId, assetId, input.unitPrice, input.date]);
        }
        await assertPosition(client, userId, assetId, input.type === "sell"
          ? "A venda é maior que a posição do ativo."
          : "O ativo ficaria com valor negativo.");
        return asset.account_id;
      }).then((accountId) => detail(userId, accountId));
    },

    /**
     * Atualiza o valor de um ativo por valor (renda fixa, fundos): lança a diferença como
     * rendimento ou perda na data informada.
     */
    async updateValue(userId: string, assetId: string, body: Fields) {
      const asset = await findAsset(pool, userId, assetId);
      if (isQuoted(asset.kind)) invalid("Em ativos com cotação, atualize a cotação.");
      const value = body.value === "0" || body.value === 0 ? "0" : parsePositiveAmount(body.value);
      const date = parseDate(body.date);
      const { rows: [current] } = await pool.query<{ value: string }>(
        `SELECT value::text FROM (${assetMetrics("AND a.id = $2")}) x`,
        [userId, assetId],
      );
      const difference = Math.round(Number(value) * 100) - Math.round(Number(current.value) * 100);
      if (difference === 0) invalid("O valor informado é igual ao valor atual.");
      await pool.query(`
        INSERT INTO investment_movements (user_id, asset_id, type, date, amount, note)
        VALUES ($1, $2, $3, $4::date, $5::numeric, 'Atualização de valor')
      `, [userId, assetId, difference > 0 ? "gain" : "loss", date, (Math.abs(difference) / 100).toFixed(2)]);
      return detail(userId, asset.account_id);
    },

    async removeMovement(userId: string, id: string) {
      const accountId = await transaction(async (client) => {
        const { rows: [movement] } = await client.query<{ asset_id: string }>(
          "SELECT asset_id FROM investment_movements WHERE user_id = $1 AND id = $2",
          [userId, id],
        );
        if (!movement) notFound("Movimentação não encontrada.");
        const asset = await findAsset(client, userId, movement.asset_id, true);
        await client.query("DELETE FROM investment_movements WHERE user_id = $1 AND id = $2", [userId, id]);
        await assertPosition(client, userId, movement.asset_id,
          "Excluir esta movimentação deixaria o ativo negativo. Exclua antes as vendas ou resgates posteriores.");
        return asset.account_id;
      });
      return detail(userId, accountId);
    },
  };
}
