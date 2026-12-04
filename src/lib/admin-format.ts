const timeZone = process.env.APP_TIME_ZONE ?? "America/Manaus";

/** Data e hora curtas no fuso do app, ou "nunca". */
export function formatDateTime(iso: string | null) {
  if (!iso) return "nunca";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone }).format(new Date(iso));
}

export function formatDate(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone }).format(new Date(iso));
}

/** (92) 99123-4567 */
export function formatPhone(digits: string) {
  return digits.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3");
}

export const percent = (part: number, total: number) => (total ? `${Math.round((part / total) * 100)}%` : "—");
