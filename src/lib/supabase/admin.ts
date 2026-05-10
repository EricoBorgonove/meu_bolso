import { createClient } from "@supabase/supabase-js";

/**
 * Cliente Supabase com service role — use APENAS em Server Components, Server Actions e Route Handlers.
 * Ignora RLS; toda query deve filtrar explicitamente por `user_id` da sessão.
 *
 * Sem genérico `Database` aqui: o cliente tipado do PostgREST falha em inferir `app_users.insert` nesta versão.
 * As tabelas continuam documentadas em `src/types/database.ts`.
 *
 * Variáveis:
 * - NEXT_PUBLIC_SUPABASE_URL
 * - SUPABASE_SERVICE_ROLE_KEY (NUNCA NEXT_PUBLIC)
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente.",
    );
  }

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
