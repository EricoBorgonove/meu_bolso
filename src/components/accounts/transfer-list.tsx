import { deleteTransferAction } from "@/actions/transfers";
import { TransferDialog } from "@/components/accounts/transfer-dialog";
import { DeleteButton } from "@/components/ui/delete-button";
import { ListRow } from "@/components/ui/list-row";
import { Money } from "@/components/ui/money";
import { formatDatePt } from "@/lib/format";
import type { Account, Transfer } from "@/types/finance";

/**
 * Transferências com editar e excluir. Com "accountId", o valor aparece com sinal do ponto de vista
 * dessa conta: + quando entra nela, − quando sai.
 */
export function TransferList({ transfers, accounts, accountId }: {
  transfers: Transfer[];
  accounts: Account[];
  accountId?: string;
}) {
  return (
    <ul className="divide-y divide-brand-50">
      {transfers.map((transfer) => {
        const sign = transfer.toAccountId === accountId ? "+ " : transfer.fromAccountId === accountId ? "− " : "";
        const label = `${transfer.fromAccountName} → ${transfer.toAccountName}`;
        return (
          <ListRow
            key={transfer.id}
            title={label}
            subtitle={`${formatDatePt(transfer.date)}${transfer.description ? ` · ${transfer.description}` : ""}`}
            value={
              <span className={sign === "+ " ? "text-brand-700" : sign ? "text-rose-700" : "text-slate-700"}>
                <Money value={transfer.amount} prefix={sign || undefined} />
              </span>
            }
            actions={
              <>
                <TransferDialog accounts={accounts} transfer={transfer} />
                <DeleteButton
                  id={transfer.id}
                  label={`transferência ${label}`}
                  action={deleteTransferAction}
                  confirmMessage={`Excluir a transferência ${label}? Os saldos das duas contas voltam ao que eram.`}
                />
              </>
            }
          />
        );
      })}
    </ul>
  );
}
