export function formatCurrencyBRL(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function formatMonthLabelPt(yyyyMm: string): string {
  const [y, m] = yyyyMm.split("-").map(Number);
  if (!y || !m) return yyyyMm;
  return new Intl.DateTimeFormat("pt-BR", {
    month: "short",
    year: "numeric",
  }).format(new Date(y, m - 1, 1));
}

/** Rótulo curto para eixos de gráfico, como "jun/26". */
export function formatMonthShortPt(yyyyMm: string): string {
  const [y, m] = yyyyMm.split("-").map(Number);
  if (!y || !m) return yyyyMm;
  const month = new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(new Date(y, m - 1, 1));
  return `${month.replace(".", "")}/${String(y).slice(-2)}`;
}

/** Soma meses a "AAAA-MM" e devolve no mesmo formato. */
export function shiftMonth(yyyyMm: string, delta: number): string {
  const [year, month] = yyyyMm.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function formatDatePt(yyyyMmDd: string): string {
  const [y, m, d] = yyyyMmDd.split("-");
  return y && m && d ? `${d}/${m}/${y}` : yyyyMmDd;
}

/** Valor como "1234,56" para preencher um campo de dinheiro. */
export function moneyInput(value: string): string {
  return value.replace(".", ",");
}
