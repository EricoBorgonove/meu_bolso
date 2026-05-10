/** Retorna o primeiro dia do mês em YYYY-MM-DD. */
export function startOfMonthDate(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

/** Retorna o último dia do mês em YYYY-MM-DD (fim do dia). */
export function endOfMonthDate(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0);
}

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Chave de mês para a coluna `budgets.month` e agregações (YYYY-MM). */
export function monthKeyFromDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

/** Início do mês há `monthsBack` meses (0 = mês atual). */
export function startOfMonthMonthsAgo(monthsBack: number, ref: Date = new Date()): Date {
  return new Date(ref.getFullYear(), ref.getMonth() - monthsBack, 1);
}
