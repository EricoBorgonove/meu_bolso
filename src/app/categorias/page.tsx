import type { Metadata } from "next";
import { deleteCategoryAction } from "@/app/categorias/actions";
import { CategoryDialog } from "@/components/categories/category-dialog";
import { DeleteButton } from "@/components/ui/delete-button";
import { cardClass } from "@/components/ui/styles";
import { getPrivateData } from "@/lib/api";
import type { Category } from "@/types/finance";

export const metadata: Metadata = { title: "Categorias" };

const groups = [
  { type: "expense", title: "Despesas" },
  { type: "income", title: "Receitas" },
] as const;

function deleteMessage({ name, transactionCount }: Category) {
  const effect = transactionCount
    ? ` ${transactionCount} ${transactionCount === 1 ? "lançamento ficará" : "lançamentos ficarão"} sem categoria e os orçamentos dela serão removidos.`
    : "";
  return `Excluir a categoria "${name}"?${effect}`;
}

export default async function CategoriasPage() {
  const categories = await getPrivateData<Category[]>("/v1/categories");

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-emerald-950">Categorias</h1>
          <p className="text-slate-600">Organize suas receitas e despesas.</p>
        </div>
        <CategoryDialog />
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        {groups.map(({ type, title }) => {
          const items = categories.filter((category) => category.type === type);
          return (
            <section key={type} className={cardClass}>
              <div className="flex items-center justify-between gap-2 border-b border-emerald-50 px-4 py-3">
                <h2 className="text-base font-semibold text-emerald-950">{title}</h2>
                <span className="text-xs text-slate-500">{items.length}</span>
              </div>
              {items.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-slate-500">Nenhuma categoria.</p>
              ) : (
                <ul className="divide-y divide-emerald-50">
                  {items.map((category) => (
                    <li key={category.id} className="flex items-center gap-3 px-4 py-2.5">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: category.color ?? "#94a3b8" }}
                        aria-hidden
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-800">{category.name}</p>
                        <p className="text-xs text-slate-500">
                          {category.transactionCount}{" "}
                          {category.transactionCount === 1 ? "lançamento" : "lançamentos"}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center">
                        <CategoryDialog category={category} />
                        <DeleteButton
                          id={category.id}
                          label={category.name}
                          action={deleteCategoryAction}
                          confirmMessage={deleteMessage(category)}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
