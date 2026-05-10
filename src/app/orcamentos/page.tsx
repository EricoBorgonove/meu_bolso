import type { Metadata } from "next";
import type { BudgetWithCategory, TransactionRow } from "@/types/database";
import { endOfMonthDate, monthKeyFromDate, startOfMonthDate, toISODate } from "@/lib/dates";
import { formatCurrencyBRL, formatMonthLabelPt } from "@/lib/format";
import { requireSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Orçamentos",
};

export default async function OrcamentosPage() {
  const { userId } = await requireSession();
  const supabase = createAdminClient();
  const now = new Date();
  const monthKey = monthKeyFromDate(now);
  const start = toISODate(startOfMonthDate(now));
  const end = toISODate(endOfMonthDate(now));

  const { data: budgetRows, error: budgetError } = await supabase
    .from("budgets")
    .select(
      `
      id,
      user_id,
      category_id,
      limit_amount,
      month,
      created_at,
      categories ( id, name, color, type )
    `,
    )
    .eq("user_id", userId)
    .eq("month", monthKey);

  const budgets = (budgetRows ?? []) as unknown as BudgetWithCategory[];

  const categoryIds = budgets
    .map((b) => b.category_id)
    .filter((id): id is string => Boolean(id));

  let spentByCategory = new Map<string, number>();

  if (categoryIds.length > 0) {
    const { data: tx } = await supabase
      .from("transactions")
      .select("category_id, amount, type, date")
      .eq("user_id", userId)
      .eq("type", "expense")
      .gte("date", start)
      .lte("date", end)
      .in("category_id", categoryIds);

    const transactions = (tx ?? []) as Pick<
      TransactionRow,
      "category_id" | "amount" | "type" | "date"
    >[];

    spentByCategory = new Map();
    for (const t of transactions) {
      if (!t.category_id) continue;
      const prev = spentByCategory.get(t.category_id) ?? 0;
      spentByCategory.set(t.category_id, prev + Number(t.amount));
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-emerald-950">Orçamentos do mês</h1>
        <p className="text-slate-600">
          Tetos por categoria para {formatMonthLabelPt(monthKey)} — dados de `budgets` e gasto real
          em `transactions`.
        </p>
        {budgetError ? (
          <p className="mt-2 text-sm text-red-600" role="alert">
            {budgetError.message}
          </p>
        ) : null}
      </header>

      <div className="grid gap-4">
        {budgets.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-emerald-200 bg-white/80 px-4 py-10 text-center text-sm text-slate-600">
            Nenhum orçamento para este mês. Insira registros em `budgets` (coluna `month` ={" "}
            <code className="rounded bg-emerald-50 px-1">{monthKey}</code>) para acompanhar o
            progresso aqui.
          </p>
        ) : (
          budgets.map((b) => {
            const limit = Number(b.limit_amount);
            const spent = b.category_id ? (spentByCategory.get(b.category_id) ?? 0) : 0;
            const ratio = limit > 0 ? Math.min(spent / limit, 1.5) : 0;
            const pctDisplay = limit > 0 ? Math.round((spent / limit) * 100) : 0;
            const over = limit > 0 && spent > limit;

            return (
              <article
                key={b.id}
                className="rounded-2xl border border-emerald-100/80 bg-white/90 p-5 shadow-sm backdrop-blur"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-semibold text-emerald-950">
                      {b.categories?.name ?? "Categoria"}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Teto: {formatCurrencyBRL(limit)} · Gasto: {formatCurrencyBRL(spent)}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-1 text-xs font-semibold",
                      over ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800",
                    )}
                  >
                    {limit > 0 ? `${pctDisplay}% usado` : "Sem teto válido"}
                  </span>
                </div>
                <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-emerald-100/80">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      over ? "bg-rose-500" : "bg-emerald-600",
                    )}
                    style={{ width: `${Math.min(ratio * 100, 100)}%` }}
                  />
                </div>
                {over ? (
                  <p className="mt-2 text-xs font-medium text-rose-700">
                    Limite ultrapassado em {formatCurrencyBRL(spent - limit)}.
                  </p>
                ) : null}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
