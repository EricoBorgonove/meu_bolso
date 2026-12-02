import { Money } from "@/components/ui/money";
import { cn } from "@/lib/utils";

/** Rentabilidade em %, sobre o total aportado; null sem aportes. */
export function resultPercent(result: string, contributed: string) {
  const base = Number(contributed);
  return base > 0 ? (Number(result) / base) * 100 : null;
}

const percent = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2, minimumFractionDigits: 2, signDisplay: "always" });

/** Resultado com sinal e cor: verde no ganho, vermelho na perda; opcionalmente com a %. */
export function Result({ result, contributed, className }: { result: string; contributed?: string; className?: string }) {
  const value = Number(result);
  const pct = contributed === undefined ? null : resultPercent(result, contributed);
  return (
    <span className={cn("tabular-nums", value > 0 ? "text-brand-700" : value < 0 ? "text-rose-700" : "text-slate-600", className)}>
      <Money value={result} prefix={value > 0 ? "+" : ""} />
      {pct === null ? null : <span className="ml-1 text-xs font-medium">({percent.format(pct)}%)</span>}
    </span>
  );
}
