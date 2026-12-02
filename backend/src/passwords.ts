/**
 * Regras de senha nova (cadastro e troca de senha). Seguem a linha do NIST SP 800-63B: tamanho
 * mínimo, sem exigir símbolos, e recusa de senhas óbvias. A lista fica no código porque a API não
 * tem acesso à internet para consultar bases de senhas vazadas.
 */
export const minPasswordLength = 10;
export const maxPasswordBytes = 72;

/** Senhas comuns com 10 ou mais caracteres (as menores já são recusadas pelo tamanho). */
const commonPasswords = new Set([
  "1234567890", "0123456789", "12345678910", "123456789012", "1234567890a", "0987654321",
  "1111111111", "0000000000", "1122334455", "1234512345", "1q2w3e4r5t", "1q2w3e4r5t6y",
  "q1w2e3r4t5", "qwertyuiop", "qwerty1234", "qwerty12345", "qwerty123456", "asdfghjkl1",
  "asdfghjkl;", "zxcvbnm123", "1qaz2wsx3edc", "qazwsxedc123", "password12", "password123",
  "password1234", "passw0rd123", "iloveyou12", "abc1234567", "abcdefghij", "abcd123456",
  "senha12345", "senha123456", "minhasenha", "minhasenha1", "minhasenha123", "senhasenha",
  "mudar12345", "mudar123456", "trocar1234", "brasil1234", "brasil12345", "flamengo123",
  "corinthians", "corinthians1", "palmeiras123", "saopaulo123", "vasco12345", "gremio12345",
  "cruzeiro123", "botafogo123", "fluminense", "fluminense1", "internacional", "meubolso123",
  "administrador", "admin12345", "welcome123", "letmein123", "princesa123", "jesus12345",
  "deusefiel", "deusefiel1", "deuseamor1", "amorzinho1", "chocolate1", "estrela123",
]);

/** Palavras que, só com números e símbolos em volta, viram senhas fáceis ("Senha@2024"). */
const weakWords = [
  "senha", "password", "passw", "qwerty", "admin", "brasil", "flamengo", "corinthians",
  "palmeiras", "saopaulo", "vasco", "gremio", "cruzeiro", "botafogo", "fluminense", "santos",
  "meubolso", "bolso", "teste", "abc", "amor", "jesus", "deus", "mudar", "trocar", "welcome",
  "iloveyou", "princesa", "familia", "dinheiro", "banco",
];

/** Devolve a mensagem de erro, ou null se a senha serve. */
export function passwordProblem(password: string, email: string): string | null {
  if ([...password].length < minPasswordLength) {
    return `A senha deve ter pelo menos ${minPasswordLength} caracteres.`;
  }
  if (Buffer.byteLength(password) > maxPasswordBytes) {
    return `A senha deve ter no máximo ${maxPasswordBytes} bytes.`;
  }
  const lower = password.toLowerCase();
  const letters = lower.normalize("NFD").replace(/[^a-z]/g, "");
  if (
    commonPasswords.has(lower)
    || weakWords.includes(letters)
    || letters === ""
    || new Set(lower).size < 5
  ) {
    return "Esta senha é muito fácil de adivinhar. Use uma frase ou combine palavras que não tenham a ver com você.";
  }
  const name = email.split("@")[0].toLowerCase();
  if (lower.includes(email) || (name.length >= 4 && lower.includes(name))) {
    return "A senha não pode conter o seu e-mail.";
  }
  return null;
}
