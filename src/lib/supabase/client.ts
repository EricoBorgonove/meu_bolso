"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";

/**
 * Cliente Supabase para o navegador (Client Components, interações após hidratação).
 *
 * Variáveis de ambiente (defina em `.env.local` localmente e no painel da Vercel em Production/Preview):
 * - NEXT_PUBLIC_SUPABASE_URL — URL do projeto (Settings → API → Project URL)
 * - NEXT_PUBLIC_SUPABASE_ANON_KEY — chave anon/pública (Settings → API → anon public)
 *
 * Nunca commite `.env.local`. Na Vercel: Project → Settings → Environment Variables.
 */
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Supabase: defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY no ambiente.",
    );
  }

  return createBrowserClient<Database>(url, anonKey);
}
