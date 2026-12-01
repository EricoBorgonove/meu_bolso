import { invalid } from "./http.js";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;
const moneyPattern = /^-?\d{1,12}(\.\d{1,2})?$/;

export type Fields = Record<string, unknown>;

export function isId(value: unknown): value is string {
  return typeof value === "string" && uuidPattern.test(value);
}

export function parseBody(value: unknown): Fields {
  if (typeof value !== "object" || value === null || Array.isArray(value)) invalid("Requisição inválida.");
  return value as Fields;
}

export function parseId(value: unknown, message: string) {
  if (!isId(value)) invalid(message);
  return value.toLowerCase();
}

/** Id opcional: ausente, vazio ou null vira null. */
export function parseOptionalId(value: unknown, message: string) {
  return value === undefined || value === null || value === "" ? null : parseId(value, message);
}

/** Forma de pagamento opcional: hoje só "pix". Vazio ou null vira null. */
export function parseMethod(value: unknown): "pix" | null {
  if (value === undefined || value === null || value === "") return null;
  if (value !== "pix") invalid("Forma de pagamento inválida.");
  return value;
}

export function parseFlowType(value: unknown): "income" | "expense" {
  if (value !== "income" && value !== "expense") invalid("Informe o tipo: receita ou despesa.");
  return value;
}

function money(value: unknown) {
  const text = typeof value === "number" ? String(value) : value;
  return typeof text === "string" && moneyPattern.test(text) ? text : null;
}

export function parsePositiveAmount(value: unknown) {
  const text = money(value);
  if (text === null || Number(text) <= 0) invalid("Informe um valor maior que zero, com até duas casas decimais.");
  return text;
}

export function parseBalance(value: unknown) {
  const text = money(value ?? "0");
  if (text === null) invalid("Informe um saldo inicial com até duas casas decimais.");
  return text;
}

export function parseDate(value: unknown) {
  const match = typeof value === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  if (match) {
    const [year, month, day] = match.slice(1).map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (year >= 1900 && date.getUTCMonth() === month - 1 && date.getUTCDate() === day) return match[0];
  }
  return invalid("Informe uma data válida no formato AAAA-MM-DD.");
}

export function parseMonth(value: unknown) {
  if (value === undefined) return null;
  if (typeof value !== "string" || !monthPattern.test(value)) invalid("Informe o mês no formato AAAA-MM.");
  return value;
}

export function parseOptionalText(value: unknown, label: string, maxLength: number) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") invalid(`${label} deve ser um texto.`);
  const text = value.trim();
  if (text.length > maxLength) invalid(`${label} deve ter no máximo ${maxLength} caracteres.`);
  return text || null;
}

export function parseRequiredText(value: unknown, label: string, maxLength: number) {
  const text = parseOptionalText(value, label, maxLength);
  if (!text) invalid(`Informe ${label.toLowerCase()}.`);
  return text;
}

/** Aplica os parsers só aos campos presentes no corpo. Exige ao menos um campo. */
export function parsePatch<T extends object>(
  body: Fields,
  parsers: { [K in keyof T]-?: (value: unknown) => T[K] },
): Partial<T> {
  const patch: Partial<T> = {};
  for (const key of Object.keys(parsers) as (keyof T & string)[]) {
    if (key in body) patch[key] = parsers[key](body[key]);
  }
  if (Object.keys(patch).length === 0) invalid("Nenhum campo para alterar.");
  return patch;
}
