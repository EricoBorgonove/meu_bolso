/**
 * Tipagens alinhadas ao schema Supabase (PostgreSQL + RLS por auth.uid()).
 * Fonte de verdade do DDL: `supabase/migrations/`. Para tipos gerados pela CLI após
 * `npm run db:start` + `npm run db:reset`: `npm run db:types` → `src/types/supabase.gen.ts`.
 */

export type TransactionType = "income" | "expense";

export type CategoryType = "income" | "expense";

export interface CategoryRow {
  id: string;
  user_id: string;
  name: string;
  type: CategoryType;
  color: string | null;
  created_at: string;
}

export interface TransactionRow {
  id: string;
  user_id: string;
  category_id: string | null;
  amount: number;
  description: string | null;
  date: string;
  type: TransactionType;
  created_at: string;
}

export interface BudgetRow {
  id: string;
  user_id: string;
  category_id: string;
  limit_amount: number;
  /** Formato recomendado: YYYY-MM (ex.: 2026-05) */
  month: string;
  created_at: string;
}

/** Linha de transação com join opcional em categories (Supabase nested select). */
export interface TransactionWithCategory extends TransactionRow {
  categories: Pick<CategoryRow, "id" | "name" | "color" | "type"> | null;
}

export interface BudgetWithCategory extends BudgetRow {
  categories: Pick<CategoryRow, "id" | "name" | "color" | "type"> | null;
}

/**
 * Formato esperado pelo cliente tipado do Supabase (Database genérico).
 * Útil para autocomplete em .insert() / .update() quando o projeto crescer.
 */
export interface Database {
  public: {
    Tables: {
      categories: {
        Row: CategoryRow;
        Insert: Omit<CategoryRow, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<CategoryRow, "id" | "user_id">>;
        Relationships: [];
      };
      transactions: {
        Row: TransactionRow;
        Insert: Omit<TransactionRow, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<TransactionRow, "id" | "user_id">>;
        Relationships: [];
      };
      budgets: {
        Row: BudgetRow;
        Insert: Omit<BudgetRow, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<BudgetRow, "id" | "user_id">>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
