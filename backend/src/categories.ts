import type { Pool } from "pg";
import { conflict, invalid, notFound } from "./http.js";
import { type Fields, parseFlowType, parsePatch, parseRequiredText } from "./validation.js";

interface CategoryInput {
  name: string;
  type: "income" | "expense";
  color: string;
}

const parsers = {
  name: (value: unknown) => parseRequiredText(value, "O nome", 40),
  type: parseFlowType,
  color: (value: unknown) => {
    if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value)) invalid("Escolha uma cor válida.");
    return value.toLowerCase();
  },
};

export function parseNewCategory(body: Fields): CategoryInput {
  return {
    name: parsers.name(body.name),
    type: parsers.type(body.type),
    color: body.color === undefined ? "#64748b" : parsers.color(body.color),
  };
}

export function parseCategoryPatch(body: Fields) {
  return parsePatch<CategoryInput>(body, parsers);
}

const categorySelect = `
  SELECT c.id, c.name, c.type, c.color,
         (SELECT count(*)::int FROM transactions t
          WHERE (t.user_id, t.category_id) = (c.user_id, c.id)) AS "transactionCount"
  FROM categories c
`;

export function createCategories(pool: Pool) {
  async function findOne(userId: string, id: string) {
    const { rows: [row] } = await pool.query<CategoryInput & { id: string; transactionCount: number }>(
      `${categorySelect} WHERE c.user_id = $1 AND c.id = $2`,
      [userId, id],
    );
    if (!row) notFound("Categoria não encontrada.");
    return row;
  }

  /** Nomes não se repetem entre categorias do mesmo tipo do usuário, ignorando maiúsculas. */
  async function ensureUniqueName(userId: string, name: string, type: string, exceptId: string | null) {
    const { rowCount } = await pool.query(`
      SELECT 1 FROM categories
      WHERE user_id = $1 AND type = $2 AND lower(name) = lower($3) AND id IS DISTINCT FROM $4::uuid
    `, [userId, type, name, exceptId]);
    if (rowCount) conflict("Já existe uma categoria com este nome.");
  }

  return {
    async list(userId: string) {
      const { rows } = await pool.query(
        `${categorySelect} WHERE c.user_id = $1 ORDER BY c.type DESC, lower(c.name), c.id`,
        [userId],
      );
      return rows;
    },

    async create(userId: string, input: CategoryInput) {
      await ensureUniqueName(userId, input.name, input.type, null);
      const { rows: [row] } = await pool.query<{ id: string }>(`
        INSERT INTO categories (user_id, name, type, color) VALUES ($1, $2, $3, $4) RETURNING id
      `, [userId, input.name, input.type, input.color]);
      return findOne(userId, row.id);
    },

    async update(userId: string, id: string, patch: Partial<CategoryInput>) {
      const current = await findOne(userId, id);
      const next = { ...current, ...patch };
      if (next.type !== current.type) {
        const { rowCount } = await pool.query(`
          SELECT 1 FROM transactions WHERE user_id = $1 AND category_id = $2
          UNION ALL
          SELECT 1 FROM budgets WHERE user_id = $1 AND category_id = $2
          LIMIT 1
        `, [userId, id]);
        if (rowCount) conflict("Esta categoria já tem lançamentos ou orçamentos e não pode mudar de tipo.");
      }
      await ensureUniqueName(userId, next.name, next.type, id);
      await pool.query(
        "UPDATE categories SET name = $3, type = $4, color = $5 WHERE user_id = $1 AND id = $2",
        [userId, id, next.name, next.type, next.color],
      );
      return findOne(userId, id);
    },

    /** Os lançamentos da categoria ficam sem categoria; os orçamentos dela são removidos. */
    async remove(userId: string, id: string) {
      const { rowCount } = await pool.query(
        "DELETE FROM categories WHERE user_id = $1 AND id = $2",
        [userId, id],
      );
      if (!rowCount) notFound("Categoria não encontrada.");
    },
  };
}
