import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { secondaryButtonClass } from "@/components/ui/styles";
import { shiftMonth } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Setas de mês anterior e seguinte em volta de um rótulo. href recebe o mês "AAAA-MM". */
export function MonthNav({ monthKey, label, href }: {
  monthKey: string;
  label: string;
  href: (month: string) => string;
}) {
  return (
    <nav aria-label="Mês" className="flex items-center gap-2">
      <Link href={href(shiftMonth(monthKey, -1))} aria-label="Mês anterior" className={cn(secondaryButtonClass, "shrink-0 p-2.5")}>
        <ChevronLeft className="h-4 w-4" aria-hidden />
      </Link>
      <p className="min-w-0 flex-1 truncate text-center text-sm font-semibold text-emerald-950 sm:flex-none sm:px-2">
        {label}
      </p>
      <Link href={href(shiftMonth(monthKey, 1))} aria-label="Próximo mês" className={cn(secondaryButtonClass, "shrink-0 p-2.5")}>
        <ChevronRight className="h-4 w-4" aria-hidden />
      </Link>
    </nav>
  );
}

/** Lê ?month=AAAA-MM; devolve "" quando ausente ou inválido. */
export function monthParam(value: string | string[] | undefined) {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : "";
}
