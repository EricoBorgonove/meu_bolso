import { Money } from "@/components/ui/money";
import { assetKindLabels, type InvestmentsSummary } from "@/types/finance";

const colors = ["bg-brand-600", "bg-navy-700", "bg-amber-500", "bg-brand-400", "bg-navy-400", "bg-brand-800", "bg-amber-300", "bg-slate-400", "bg-navy-200"];

/** Distribuição do patrimônio investido por tipo de ativo, em barras horizontais. */
export function Allocation({ allocation }: { allocation: InvestmentsSummary["allocation"] }) {
  const total = allocation.reduce((sum, { value }) => sum + Number(value), 0);
  if (!total) return null;
  return (
    <div className="space-y-3">
      <div className="flex h-3 overflow-hidden rounded-full bg-slate-100" aria-hidden>
        {allocation.map(({ kind, value }, index) => (
          <span key={kind} className={colors[index % colors.length]} style={{ width: `${(Number(value) / total) * 100}%` }} />
        ))}
      </div>
      <ul className="space-y-2">
        {allocation.map(({ kind, value }, index) => (
          <li key={kind} className="flex items-center gap-2 text-sm">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${colors[index % colors.length]}`} aria-hidden />
            <span className="flex-1 text-slate-700">{assetKindLabels[kind]}</span>
            <span className="tabular-nums text-slate-500">{((Number(value) / total) * 100).toFixed(1).replace(".", ",")}%</span>
            <span className="w-28 text-right font-medium tabular-nums text-navy-950"><Money value={value} /></span>
          </li>
        ))}
      </ul>
    </div>
  );
}
