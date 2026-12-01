import type { Metadata } from "next";
import { deleteBudgetAction } from "@/actions/budgets";
import { BudgetDialog } from "@/components/budgets/budget-dialog";
import { BudgetProgress } from "@/components/budgets/budget-progress";
import { CopyBudgetsButton } from "@/components/budgets/copy-budgets-button";
import { DeleteButton } from "@/components/ui/delete-button";
import { MonthNav, monthParam } from "@/components/ui/month-nav";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { cardClass } from "@/components/ui/styles";
import { getPrivateData } from "@/lib/api";
import { formatMonthLabelPt } from "@/lib/format";
import type { BudgetsData, Category } from "@/types/finance";

export const metadata: Metadata = { title: "Orçamentos" };

export default async function OrcamentosPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const month = monthParam((await searchParams).month);
  const [data, categories] = await Promise.all([
    getPrivateData<BudgetsData>(`/v1/budgets${month ? `?month=${month}` : ""}`),
    getPrivateData<Category[]>("/v1/categories"),
  ]);
  const { monthKey, budgets } = data;
  const used = new Set(budgets.map(({ categoryId }) => categoryId));
  const available = categories.filter(({ type, id }) => type === "expense" && !used.has(id));
  const planned = budgets.reduce((sum, { limit }) => sum + Number(limit), 0);
  const spent = budgets.reduce((sum, budget) => sum + Number(budget.spent), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orçamentos"
        description="Defina quanto quer gastar em cada categoria no mês e acompanhe o quanto já foi."
        action={<BudgetDialog monthKey={monthKey} categories={available} />}
      />
      <MonthNav monthKey={monthKey} label={formatMonthLabelPt(monthKey)} href={(value) => `/orcamentos?month=${value}`} />

      {budgets.length > 0 ? (
        <section className="grid gap-2 sm:grid-cols-3 sm:gap-4">
          <StatCard title="Orçado" value={planned} />
          <StatCard title="Gasto nas categorias" value={spent} tone="expense" />
          <StatCard title="Ainda posso gastar" value={planned - spent} />
        </section>
      ) : null}

      <section className={cardClass}>
        {budgets.length === 0 ? (
          <div className="space-y-4 px-4 py-10 text-center">
            <p className="text-sm text-slate-500">
              Nenhum orçamento em {formatMonthLabelPt(monthKey)}. Crie um teto para uma categoria, como
              “Alimentação até R$ 800”, e acompanhe aqui quanto já foi gasto.
            </p>
            {data.previousMonthCount > 0 ? (
              <CopyBudgetsButton monthKey={monthKey} count={data.previousMonthCount} />
            ) : null}
          </div>
        ) : (
          <ul className="divide-y divide-emerald-50">
            {budgets.map((budget) => (
              <li key={budget.id} className="flex items-center gap-2 px-4 py-4">
                <BudgetProgress budget={budget} />
                <div className="-mr-2 flex shrink-0 items-center">
                  <BudgetDialog monthKey={monthKey} budget={budget} />
                  <DeleteButton
                    id={budget.id}
                    label={`orçamento de ${budget.name}`}
                    action={deleteBudgetAction}
                    confirmMessage={`Excluir o orçamento de "${budget.name}" em ${formatMonthLabelPt(monthKey)}?`}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
