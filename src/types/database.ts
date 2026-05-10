/**
 * Tipagens alinhadas ao schema Supabase (PostgreSQL).
 * Acesso no app: apenas service role no servidor + filtro por `user_id` da sessão.
 * Contas: tabela `app_users` (sem Supabase Auth).
 */

export type TransactionType = "income" | "expense";

export type CategoryType = "income" | "expense";

export interface AppUserRow {
  id: string;
  email: string;
  password_hash: string;
  created_at: string;
}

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

export interface Database {
  public: {
    Tables: {
      app_users: {
        Row: AppUserRow;
        Insert: {
          email: string;
          password_hash: string;
          id?: string;
          created_at?: string;
        };
        Update: Partial<{ email: string; password_hash: string }>;
        Relationships: [];
      };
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
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
