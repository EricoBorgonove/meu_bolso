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

/** Data em que vence, no mês "AAAA-MM", uma fatura com vencimento no dia indicado. */
export function dueDateIn(yyyyMm: string, day: number): string {
  const [year, month] = yyyyMm.split("-").map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${yyyyMm}-${String(Math.min(day, last)).padStart(2, "0")}`;
}

/** Valor como "1234,56" para preencher um campo de dinheiro. */
export function moneyInput(value: string): string {
  return value.replace(".", ",");
}

/** Data de hoje no fuso do navegador, em "AAAA-MM-DD". Use só em código que roda no cliente. */
export function localToday(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Como a recorrência se repete: "Todo mês, dia 5", "Toda segunda-feira", "Todo ano, 10/05". */
export function describeFrequency(frequency: "weekly" | "monthly" | "yearly", startDate: string): string {
  const [year, month, day] = startDate.split("-").map(Number);
  if (frequency === "monthly") return `Todo mês, dia ${day}`;
  if (frequency === "yearly") return `Todo ano, ${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}`;
  const weekday = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, month - 1, day)));
  return `Toda ${weekday}`;
}

/** Preço unitário em reais, com até 8 casas (cripto e frações de centavo). */
export function formatPriceBRL(value: number | string): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 8,
  }).format(Number(value));
}

/** Quantidade com até 8 casas: "1.234,5". */
export function formatQuantity(value: number | string): string {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 8 }).format(Number(value));
}

/** "32.03" → "32,03", para preencher campos de número decimal. */
export function decimalInput(value: string): string {
  return value.replace(".", ",");
}
