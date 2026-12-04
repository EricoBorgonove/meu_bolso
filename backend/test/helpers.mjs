import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";

export const password = "Test-only-strong-password";

/** Acrescenta os dois dígitos verificadores a 9 dígitos. */
export function cpfFrom(base) {
  const digits = [...base].map(Number);
  for (const position of [9, 10]) {
    const sum = digits.slice(0, position).reduce((total, digit, index) => total + digit * (position + 1 - index), 0);
    digits.push(((sum * 10) % 11) % 10);
  }
  return digits.join("");
}

/** Dados pessoais válidos, com um CPF aleatório diferente a cada chamada. */
export function person(overrides = {}) {
  const base = String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
  return {
    name: "Pessoa de Teste",
    cpf: cpfFrom(base),
    birthDate: "1990-05-20",
    phone: "(92) 99123-4567",
    city: "Manaus",
    state: "AM",
    acceptTerms: true,
    ...overrides,
  };
}

/** Abre o ambiente de teste: requisições à API, banco de migração e limpeza das contas criadas. */
export function setup() {
  const api = process.env.TEST_API_URL;
  const database = process.env.TEST_DATABASE_URL;
  assert.ok(api && database, "Use uma API e um PostgreSQL descartáveis para o teste.");
  const db = new pg.Pool({ connectionString: database });
  const runId = randomUUID();
  const emails = [];
  // Cada arquivo de teste usa um IP próprio, para os limites de tentativas não se somarem.
  const ip = `test-${runId}`;

  const request = (path, { method, body, cookie, from = ip, agent } = {}) => fetch(`${api}/v1/${path}`, {
    method: method ?? (body === undefined ? "GET" : "POST"),
    headers: {
      "x-client-ip": from,
      ...(agent ? { "x-client-user-agent": agent } : {}),
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(cookie ? { cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  return {
    db,
    request,
    email: (prefix) => `${prefix}-${runId}@example.com`,

    async json(response, status) {
      assert.equal(response.status, status, await response.clone().text());
      return response.status === 204 ? null : response.json();
    },

    async register(prefix) {
      const email = `${prefix}-${runId}@example.com`;
      const response = await request("auth/register", { body: { ...person({ name: `Pessoa ${prefix}` }), email, password } });
      assert.equal(response.status, 201);
      emails.push(email);
      const { userId } = await response.json();
      return { email, userId, cookie: response.headers.get("set-cookie").split(";")[0] };
    },

    track(email) {
      emails.push(email);
    },

    async cleanup() {
      try {
        if (emails.length) await db.query("DELETE FROM app_users WHERE email = ANY($1)", [emails]);
        await db.query("DELETE FROM auth_attempts WHERE strpos(email, $1) > 0 OR strpos(ip, $1) > 0", [runId]);
      } finally {
        await db.end();
      }
    },
  };
}
