import type { Metadata } from "next";
import { deleteCategoryAction } from "@/actions/categories";
import { CategoryDialog } from "@/components/categories/category-dialog";
import { DeleteButton } from "@/components/ui/delete-button";
import { EmptyState, ListRow } from "@/components/ui/list-row";
import { PageHeader } from "@/components/ui/page-header";
import { cardClass } from "@/components/ui/styles";
import { getPrivateData } from "@/lib/api";
import type { Category } from "@/types/finance";

export const metadata: Metadata = { title: "Categorias" };

const groups = [
  { type: "expense", title: "Despesas" },
  { type: "income", title: "Receitas" },
] as const;

function countLabel(count: number) {
  return `${count} ${count === 1 ? "lançamento" : "lançamentos"}`;
}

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
      <PageHeader title="Categorias" description="Organize suas receitas e despesas." action={<CategoryDialog />} />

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
                <EmptyState>Nenhuma categoria.</EmptyState>
              ) : (
                <ul className="divide-y divide-emerald-50">
                  {items.map((category) => (
                    <ListRow
                      key={category.id}
                      color={category.color}
                      title={category.name}
                      subtitle={countLabel(category.transactionCount)}
                      actions={
                        <>
                          <CategoryDialog category={category} />
                          <DeleteButton
                            id={category.id}
                            label={category.name}
                            action={deleteCategoryAction}
                            confirmMessage={deleteMessage(category)}
                          />
                        </>
                      }
                    />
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
