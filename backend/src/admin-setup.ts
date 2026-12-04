/**
 * Gera as credenciais do administrador para o ambiente da API, sem gravar nada em disco nem no banco:
 *
 *   node dist/admin-setup.js admin@exemplo.com
 *
 * Pede a senha sem mostrá-la, cria o segredo do aplicativo autenticador, confere um código do
 * aplicativo e imprime ADMIN_EMAIL, ADMIN_PASSWORD_HASH e ADMIN_TOTP_SECRET para colar no ambiente.
 */
import { hash } from "bcryptjs";
import { createInterface } from "node:readline";
import { passwordProblem } from "./passwords.js";
import { decodeBase32, matchTotp, newTotpSecret, totpUri } from "./totp.js";

const minAdminPassword = 14;

const input = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
let muted = false;
const writer = input as unknown as { _writeToOutput: (text: string) => void; output: NodeJS.WriteStream };
writer._writeToOutput = (text) => {
  if (!muted || text.includes("\n")) writer.output.write(muted ? "\n" : text);
};

function ask(question: string, hidden = false) {
  return new Promise<string>((resolve) => {
    input.question(question, (answer) => {
      muted = false;
      resolve(answer);
    });
    muted = hidden;
  });
}

const email = (process.argv[2] ?? "").trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Uso: node dist/admin-setup.js admin@exemplo.com");
  process.exit(1);
}

let password = "";
for (;;) {
  password = await ask("Senha do administrador (não aparece ao digitar): ", true);
  const problem = [...password].length < minAdminPassword
    ? `A senha do administrador deve ter pelo menos ${minAdminPassword} caracteres.`
    : passwordProblem(password, email);
  if (problem) {
    console.log(problem);
    continue;
  }
  if (await ask("Repita a senha: ", true) === password) break;
  console.log("As senhas não coincidem.");
}

const secret = newTotpSecret();
console.log(`
No aplicativo autenticador (Google Authenticator, Authy, Microsoft Authenticator...), adicione
uma conta com "Inserir chave de configuração" (ou "Digitar chave"):

  Conta: Meu Bolso Admin
  Chave: ${secret.match(/.{4}/g)!.join(" ")}
  Tipo:  baseado no tempo

Ou gere um QR code deste endereço num computador de confiança:
  ${totpUri(secret, email)}
`);

for (let attempt = 1; ; attempt++) {
  const code = (await ask("Código de 6 dígitos que o aplicativo mostra agora: ")).replace(/\s/g, "");
  if (matchTotp(decodeBase32(secret), code) !== null) break;
  if (attempt === 3) {
    console.error("Código não confere. Confira a chave e o relógio do celular e rode o script de novo.");
    process.exit(1);
  }
  console.log("Código não confere. Tente de novo.");
}
input.close();

const encodedHash = Buffer.from(await hash(password, 12)).toString("base64url");
console.log(`
Tudo certo. Cole estas três linhas no ambiente da API (no Dokploy: aba Environment) e faça o deploy.
Guarde a chave do autenticador: sem ela, só gerando tudo de novo.

ADMIN_EMAIL=${email}
ADMIN_PASSWORD_HASH=${encodedHash}
ADMIN_TOTP_SECRET=${secret}
`);
