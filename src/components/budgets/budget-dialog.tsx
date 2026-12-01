"use client";

import { createBudgetAction, updateBudgetAction } from "@/actions/budgets";
import { FormDialog } from "@/components/ui/form-dialog";
import { FormError, MoneyField, SubmitButton } from "@/components/ui/form-parts";
import { fieldClass, labelClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import { formatMonthLabelPt, moneyInput } from "@/lib/format";
import type { Budget, Category } from "@/types/finance";

interface BudgetDialogProps {
  monthKey: string;
  budget?: Budget;
  /** Categorias de despesa ainda sem orçamento no mês (para um orçamento novo). */
  categories?: Category[];
}

export function BudgetDialog({ budget, categories = [], monthKey }: BudgetDialogProps) {
  if (!budget && categories.length === 0) return null;
  return (
    <FormDialog
      title={budget ? `Orçamento de ${budget.name}` : `Novo orçamento · ${formatMonthLabelPt(monthKey)}`}
      createLabel={budget ? undefined : "Novo orçamento"}
      editLabel={`Editar orçamento de ${budget?.name ?? ""}`}
    >
      {(close) => <BudgetForm budget={budget} categories={categories} monthKey={monthKey} onDone={close} />}
    </FormDialog>
  );
}

function BudgetForm({ budget, categories = [], monthKey, onDone }: BudgetDialogProps & { onDone: () => void }) {
  const [state, formAction, pending] = useFormAction(budget ? updateBudgetAction : createBudgetAction, onDone);

  return (
    <form onSubmit={formAction} className="space-y-4 px-5 py-4">
      {budget ? (
        <input type="hidden" name="id" value={budget.id} />
      ) : (
        <>
          <input type="hidden" name="month" value={monthKey} />
          <div className="space-y-1">
            <label htmlFor="budget-category" className={labelClass}>Categoria de despesa</label>
            <select id="budget-category" name="categoryId" required className={fieldClass}>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </div>
        </>
      )}
      <MoneyField
        id="budget-limit"
        name="limit"
        label="Quanto posso gastar no mês (R$)"
        defaultValue={budget && moneyInput(budget.limit)}
        hint="Somamos as despesas da categoria no mês, em contas e cartões, e avisamos quando passar do teto."
      />
      <FormError state={state} />
      <SubmitButton pending={pending} />
    </form>
  );
}
