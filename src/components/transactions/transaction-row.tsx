import { deleteTransactionAction } from "@/actions/transactions";
import { DeleteButton } from "@/components/ui/delete-button";
import type { Transaction } from "@/types/finance";

/** Título do lançamento na lista, com "(2/10)" nas parcelas. */
export function transactionLabel(row: Transaction, fallback = "Lançamento") {
  const label = row.description ?? row.categoryName ?? fallback;
  return row.installmentCount ? `${label} (${row.installmentNumber}/${row.installmentCount})` : label;
}

/** Excluir uma parcela exclui a compra parcelada inteira; os demais lançamentos, só eles. */
export function TransactionDeleteButton({ row }: { row: Transaction }) {
  const label = transactionLabel(row);
  const grouped = row.installmentCount !== null;
  return (
    <DeleteButton
      id={row.id}
      label={label}
      action={deleteTransactionAction}
      extraFields={grouped ? { scope: "installments" } : undefined}
      confirmMessage={
        grouped
          ? `Excluir a compra parcelada "${row.description ?? row.categoryName ?? "sem descrição"}" inteira, com as ${row.installmentCount} parcelas?`
          : `Excluir o lançamento "${label}"? Esta ação não pode ser desfeita.`
      }
    />
  );
}
