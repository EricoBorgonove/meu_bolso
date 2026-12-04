import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Códigos de 6 dígitos que mudam a cada 30 segundos (TOTP, RFC 6238), compatíveis com Google
 * Authenticator, Authy, Microsoft Authenticator e outros aplicativos autenticadores.
 */
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const period = 30;

/** Segredo novo de 160 bits, em base32 (o formato que os aplicativos aceitam). */
export function newTotpSecret() {
  const bytes = randomBytes(20);
  let bits = "";
  for (const byte of bytes) bits += byte.toString(2).padStart(8, "0");
  return bits.match(/.{5}/g)!.map((chunk) => alphabet[parseInt(chunk, 2)]).join("");
}

export function decodeBase32(secret: string) {
  const clean = secret.toUpperCase().replace(/[\s=]/g, "");
  if (!/^[A-Z2-7]+$/.test(clean)) throw new Error("Segredo TOTP inválido.");
  const bits = [...clean].map((char) => alphabet.indexOf(char).toString(2).padStart(5, "0")).join("");
  return Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)));
}

/** Código do passo de tempo informado (passo = segundos desde 1970 / 30). */
export function totpCode(key: Buffer, step: number) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac("sha1", key).update(counter).digest();
  const offset = digest[digest.length - 1] & 0xf;
  const value = (digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return String(value).padStart(6, "0");
}

export const currentStep = (now = Date.now()) => Math.floor(now / 1000 / period);

/**
 * Passo de tempo do código, aceitando um passo antes e um depois (relógio do celular adiantado ou
 * atrasado), ou null se o código não confere.
 */
export function matchTotp(key: Buffer, code: string, now = Date.now()) {
  if (!/^\d{6}$/.test(code)) return null;
  const step = currentStep(now);
  for (const candidate of [step - 1, step, step + 1]) {
    if (timingSafeEqual(Buffer.from(totpCode(key, candidate)), Buffer.from(code))) return candidate;
  }
  return null;
}

/** Endereço otpauth:// para cadastrar o segredo no aplicativo. */
export function totpUri(secret: string, account: string) {
  const label = encodeURIComponent(`Meu Bolso Admin:${account}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent("Meu Bolso Admin")}&algorithm=SHA1&digits=6&period=30`;
}
