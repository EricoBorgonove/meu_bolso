import type { Metadata } from "next";
import type { BudgetsData } from "@/types/finance";
import { Money } from "@/components/ui/money";
import { formatMonthLabelPt } from "@/lib/format";
import { getPrivateData } from "@/lib/api";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Orçamentos" };

export default async function OrcamentosPage() {
  const { monthKey, budgets } = await getPrivateData<BudgetsData>("/v1/budgets");

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-emerald-950">Orçamentos do mês</h1>
        <p className="text-slate-600">
          Tetos por categoria para {formatMonthLabelPt(monthKey)}.
        </p>
      </header>

      <div className="grid gap-4">
        {budgets.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-emerald-200 bg-white/80 px-4 py-10 text-center text-sm text-slate-600">
            Nenhum orçamento para este mês.
          </p>
        ) : (
          budgets.map((b) => {
            const limit = Number(b.limit);
            const spent = Number(b.spent);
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
                      {b.name}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Teto: <Money value={limit} /> · Gasto: <Money value={spent} />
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
                    Limite ultrapassado em <Money value={spent - limit} />.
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
