import { invalid } from "./http.js";
import { type Fields, parseDate, parseRequiredText } from "./validation.js";

export const states = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA",
  "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
] as const;

/** Idade mínima para abrir conta. */
export const minimumAge = 18;

/** Dados pessoais pedidos no cadastro. */
export interface PersonInput {
  name: string;
  cpf: string;
  birthDate: string;
  phone: string;
  city: string;
  state: string;
}

const digits = (value: unknown) => (typeof value === "string" ? value.replace(/\D/g, "") : "");

/** Nome completo, com espaços repetidos reduzidos a um. */
export function parseName(value: unknown) {
  const name = parseRequiredText(value, "Seu nome completo", 80).replace(/\s+/g, " ");
  if (name.length < 3 || !/\p{L}/u.test(name)) invalid("Informe seu nome completo.");
  return name;
}

/** CPF com ou sem pontuação; confere os dois dígitos verificadores. Guarda só os 11 dígitos. */
export function parseCpf(value: unknown) {
  const cpf = digits(value);
  const valid = cpf.length === 11 && !/^(\d)\1{10}$/.test(cpf) && [9, 10].every((position) => {
    let sum = 0;
    for (let index = 0; index < position; index++) sum += Number(cpf[index]) * (position + 1 - index);
    return ((sum * 10) % 11) % 10 === Number(cpf[position]);
  });
  if (!valid) invalid("Informe um CPF válido.");
  return cpf;
}

/** Data de nascimento; exige a idade mínima e uma idade plausível. */
export function parseBirthDate(value: unknown, today: string) {
  if (value === undefined || value === null || value === "") invalid("Informe sua data de nascimento.");
  const birthDate = parseDate(value);
  const [year, month, day] = birthDate.split("-").map(Number);
  const [thisYear, thisMonth, thisDay] = today.split("-").map(Number);
  const age = thisYear - year - (thisMonth < month || (thisMonth === month && thisDay < day) ? 1 : 0);
  if (age < 0 || age > 120) invalid("Informe uma data de nascimento válida.");
  if (age < minimumAge) invalid(`É preciso ter pelo menos ${minimumAge} anos para criar uma conta.`);
  return birthDate;
}

/** Celular brasileiro com DDD, com ou sem +55 e pontuação. Guarda os 11 dígitos. */
export function parsePhone(value: unknown) {
  let phone = digits(value);
  if (phone.length === 13 && phone.startsWith("55")) phone = phone.slice(2);
  if (!/^[1-9]{2}9\d{8}$/.test(phone)) invalid("Informe um celular válido com DDD, como (92) 99123-4567.");
  return phone;
}

export function parseCity(value: unknown) {
  const city = parseRequiredText(value, "Sua cidade", 80).replace(/\s+/g, " ");
  if (city.length < 2 || !/\p{L}/u.test(city)) invalid("Informe sua cidade.");
  return city;
}

export function parseState(value: unknown) {
  const state = typeof value === "string" ? value.trim().toUpperCase() : "";
  if (!(states as readonly string[]).includes(state)) invalid("Escolha o estado (UF).");
  return state;
}

export function parsePerson(body: Fields, today: string): PersonInput {
  return {
    name: parseName(body.name),
    cpf: parseCpf(body.cpf),
    birthDate: parseBirthDate(body.birthDate, today),
    phone: parsePhone(body.phone),
    city: parseCity(body.city),
    state: parseState(body.state),
  };
}

/** Campos que a pessoa pode alterar depois. CPF e nascimento identificam a conta e ficam fixos. */
const editable = { name: parseName, phone: parsePhone, city: parseCity, state: parseState };
export type ProfilePatch = Partial<Record<keyof typeof editable, string>>;

export function parseProfilePatch(body: Fields): ProfilePatch {
  const patch: ProfilePatch = {};
  for (const key of Object.keys(editable) as (keyof typeof editable)[]) {
    if (key in body) patch[key] = editable[key](body[key]);
  }
  if (!Object.keys(patch).length) invalid("Nenhum campo para alterar.");
  return patch;
}
