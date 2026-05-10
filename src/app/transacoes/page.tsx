import type { Metadata } from "next";
import type { TransactionWithCategory } from "@/types/database";
import { formatCurrencyBRL } from "@/lib/format";
import { requireSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = {
  title: "Transações",
};

export default async function TransacoesPage() {
  const { userId } = await requireSession();
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from("transactions")
    .select(
      `
      id,
      user_id,
      category_id,
      amount,
      description,
      date,
      type,
      created_at,
      categories ( id, name, color, type )
    `,
    )
    .eq("user_id", userId)
    .order("date", { ascending: false })
    .limit(50);

  const rows = (data ?? []) as unknown as TransactionWithCategory[];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-emerald-950">Transações</h1>
        <p className="text-slate-600">Últimos lançamentos lidos do Supabase.</p>
        {error ? (
          <p className="mt-2 text-sm text-red-600" role="alert">
            {error.message}
          </p>
        ) : null}
      </header>

      <div className="overflow-hidden rounded-2xl border border-emerald-100/80 bg-white/90 shadow-sm backdrop-blur">
        <table className="min-w-full divide-y divide-emerald-100 text-sm">
          <thead className="bg-emerald-50/80 text-left text-xs font-semibold uppercase tracking-wide text-emerald-900">
            <tr>
              <th className="px-4 py-3">Data</th>
              <th className="px-4 py-3">Descrição</th>
              <th className="px-4 py-3">Categoria</th>
              <th className="px-4 py-3">Tipo</th>
              <th className="px-4 py-3 text-right">Valor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-emerald-50">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                  Nenhuma transação encontrada. Cadastre em breve pelo formulário rápido.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="hover:bg-emerald-50/40">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">{row.date}</td>
                  <td className="max-w-xs truncate px-4 py-3 text-slate-800">
                    {row.description ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                      style={{
                        borderLeft: `3px solid ${row.categories?.color ?? "#94a3b8"}`,
                      }}
                    >
                      {row.categories?.name ?? "Sem categoria"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        row.type === "income"
                          ? "rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800"
                          : "rounded-full bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-800"
                      }
                    >
                      {row.type === "income" ? "Receita" : "Despesa"}
                    </span>
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-medium tabular-nums ${
                      row.type === "income" ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {formatCurrencyBRL(Number(row.amount))}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
