import { Money } from "@/components/ui/money";
import { cn } from "@/lib/utils";
import type { CreditCard } from "@/types/finance";

/** Barra do limite usado (compras ainda não pagas) e o quanto resta. */
export function CardLimit({ card }: { card: CreditCard }) {
  const ratio = Math.min(Math.max(Number(card.used) / Number(card.limit), 0), 1);
  return (
    <div className="space-y-1.5">
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-emerald-100/80"
        role="progressbar"
        aria-label={`Limite usado do ${card.name}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(ratio * 100)}
      >
        <div className={cn("h-full rounded-full", ratio >= 0.9 ? "bg-rose-500" : "bg-emerald-600")} style={{ width: `${ratio * 100}%` }} />
      </div>
      <p className="text-xs text-slate-500">
        Disponível <Money value={card.available} /> de <Money value={card.limit} />
      </p>
    </div>
  );
}
