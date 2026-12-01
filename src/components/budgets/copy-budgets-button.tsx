"use client";

import { Copy } from "lucide-react";
import { copyBudgetsAction } from "@/actions/budgets";
import { FormError } from "@/components/ui/form-parts";
import { secondaryButtonClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";

export function CopyBudgetsButton({ monthKey, count }: { monthKey: string; count: number }) {
  const [state, formAction, pending] = useFormAction(copyBudgetsAction);

  return (
    <form onSubmit={formAction} className="flex flex-col items-center gap-2">
      <input type="hidden" name="month" value={monthKey} />
      <button type="submit" disabled={pending} className={`${secondaryButtonClass} gap-2`}>
        <Copy className="h-4 w-4" aria-hidden />
        {pending ? "Copiando…" : `Copiar ${count === 1 ? "o orçamento" : `os ${count} orçamentos`} do mês anterior`}
      </button>
      <FormError state={state} />
    </form>
  );
}
