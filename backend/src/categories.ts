import type { Pool } from "pg";

export function createCategories(pool: Pool) {
  return {
    async list(userId: string) {
      const { rows } = await pool.query(`
        SELECT id, name, type, color FROM categories
        WHERE user_id = $1
        ORDER BY type DESC, name, id
      `, [userId]);
      return rows;
    },
  };
}
