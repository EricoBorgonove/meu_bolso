import { formatCurrencyBRL } from "@/lib/format";
import { hiddenMoney } from "@/lib/privacy";

/**
 * Valor em reais que respeita o modo "ocultar valores". Funciona em componentes de
 * servidor e de cliente: o CSS global esconde o valor real dentro de [data-hide-values].
 */
export function Money({ value, prefix = "" }: { value: number | string; prefix?: string }) {
  return (
    <span className="money">
      <span className="money-value">{prefix}{formatCurrencyBRL(Number(value))}</span>
      <span className="money-mask" aria-label="Valor oculto">{hiddenMoney}</span>
    </span>
  );
}
