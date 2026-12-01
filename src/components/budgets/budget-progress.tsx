import { Money } from "@/components/ui/money";
import { cn } from "@/lib/utils";
import type { Budget } from "@/types/finance";

/** Quanto do teto já foi gasto: verde até 80%, âmbar até 100% e vermelho acima. */
export function budgetUsage({ limit, spent }: Pick<Budget, "limit" | "spent">) {
  const ratio = Number(limit) > 0 ? Number(spent) / Number(limit) : 0;
  const level = ratio > 1 ? "over" : ratio >= 0.8 ? "warning" : "ok";
  return { ratio, level, percent: Math.round(ratio * 100) } as const;
}

const bar = { ok: "bg-emerald-600", warning: "bg-amber-500", over: "bg-rose-500" };
const badge = {
  ok: "bg-emerald-100 text-emerald-800",
  warning: "bg-amber-100 text-amber-800",
  over: "bg-rose-100 text-rose-800",
};

export function BudgetProgress({ budget }: { budget: Budget }) {
  const { ratio, level, percent } = budgetUsage(budget);
  const left = Number(budget.limit) - Number(budget.spent);

  return (
    <div className="min-w-0 flex-1 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="flex min-w-0 items-center gap-2 text-sm font-medium text-slate-800">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: budget.color ?? "#94a3b8" }} aria-hidden />
          <span className="truncate">{budget.name}</span>
        </p>
        <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold", badge[level])}>{percent}%</span>
      </div>
      <div
        className="h-2.5 w-full overflow-hidden rounded-full bg-emerald-100/80"
        role="progressbar"
        aria-label={`Orçamento de ${budget.name}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(percent, 100)}
      >
        <div className={cn("h-full rounded-full", bar[level])} style={{ width: `${Math.min(ratio, 1) * 100}%` }} />
      </div>
      <p className="text-xs text-slate-500">
        <Money value={budget.spent} /> de <Money value={budget.limit} />
        {" · "}
        {left >= 0 ? (
          <>restam <Money value={left} /></>
        ) : (
          <span className="font-medium text-rose-700">passou <Money value={-left} /></span>
        )}
      </p>
    </div>
  );
}
