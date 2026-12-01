"use client";

import { createCategoryAction, updateCategoryAction } from "@/app/categorias/actions";
import { FormDialog } from "@/components/ui/form-dialog";
import { FormError, SubmitButton } from "@/components/ui/form-parts";
import { fieldClass, labelClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import type { Category } from "@/types/finance";

interface CategoryDialogProps {
  category?: Category;
  /** Tipo pré-selecionado em uma nova categoria. */
  type?: Category["type"];
  createLabel?: string;
}

export function CategoryDialog({ category, type = "expense", createLabel = "Nova categoria" }: CategoryDialogProps) {
  return (
    <FormDialog
      title={category ? "Editar categoria" : "Nova categoria"}
      createLabel={category ? undefined : createLabel}
      editLabel={`Editar ${category?.name ?? "categoria"}`}
    >
      {(close) => <CategoryForm category={category} type={type} onDone={close} />}
    </FormDialog>
  );
}

function CategoryForm({ category, type, onDone }: CategoryDialogProps & { onDone: () => void }) {
  const [state, formAction, pending] = useFormAction(
    category ? updateCategoryAction : createCategoryAction,
    onDone,
  );
  const locked = Boolean(category?.transactionCount);

  return (
    <form action={formAction} className="space-y-4 px-5 py-4">
      {category ? <input type="hidden" name="id" value={category.id} /> : null}
      <div className="space-y-1">
        <label htmlFor="category-name" className={labelClass}>Nome</label>
        <input
          id="category-name"
          name="name"
          required
          maxLength={40}
          placeholder="Ex.: Mercado, Pets, Freelance"
          defaultValue={category?.name}
          className={fieldClass}
        />
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-3">
        <div className="space-y-1">
          <label htmlFor="category-type" className={labelClass}>Tipo</label>
          {/* Um select desabilitado não é enviado; o campo oculto mantém o tipo atual. */}
          {locked ? <input type="hidden" name="type" value={category?.type} /> : null}
          <select
            id="category-type"
            name={locked ? undefined : "type"}
            disabled={locked}
            defaultValue={category?.type ?? type}
            className={fieldClass}
          >
            <option value="expense">Despesa</option>
            <option value="income">Receita</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="category-color" className={labelClass}>Cor</label>
          <input
            id="category-color"
            name="color"
            type="color"
            defaultValue={category?.color ?? "#64748b"}
            className="h-11 w-16 cursor-pointer rounded-xl border border-emerald-100 bg-white p-1"
          />
        </div>
      </div>
      {locked ? (
        <p className="text-xs text-slate-500">O tipo não muda porque a categoria já tem lançamentos.</p>
      ) : null}
      <FormError state={state} />
      <SubmitButton pending={pending} />
    </form>
  );
}
