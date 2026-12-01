import { cn } from "@/lib/utils";
import { invoiceStatusLabels, type Invoice } from "@/types/finance";

const tones: Record<Invoice["status"], string> = {
  open: "bg-sky-100 text-sky-800",
  closed: "bg-amber-100 text-amber-800",
  paid: "bg-emerald-100 text-emerald-800",
  overdue: "bg-rose-100 text-rose-800",
};

export function InvoiceStatus({ status }: { status: Invoice["status"] }) {
  return (
    <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", tones[status])}>
      {invoiceStatusLabels[status]}
    </span>
  );
}
