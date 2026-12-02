import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { password, person, setup } from "./helpers.mjs";

test("limite de tentativas: bloqueia senha errada repetida e cadastros em massa", async () => {
  const t = setup();
  const { db, request, json } = t;
  const login = (email, pass, from) => request("auth/login", { body: { email, password: pass }, from });
  const age = (where, params) => db.query(
    `UPDATE auth_attempts SET created_at = created_at - interval '2 hours' WHERE ${where}`, params,
  );

  try {
    const { email } = await t.register("throttle");

    // Um login certo zera a contagem de erros do e-mail.
    for (let i = 0; i < 7; i++) await json(await login(email, "senha-errada-123"), 401);
    await json(await login(email, password), 200);
    for (let i = 0; i < 8; i++) await json(await login(email, "senha-errada-123"), 401);

    // Na 9ª tentativa, bloqueia mesmo com a senha certa e mesmo vindo de outro IP.
    const blocked = await login(email, password, `outro-${randomUUID()}`);
    assert.equal(blocked.status, 429);
    assert.match((await blocked.json()).error, /Tente de novo em 15 minutos/);
    assert.ok(Number(blocked.headers.get("retry-after")) > 800);

    // Passada a janela, volta a aceitar.
    await age("email = $1", [email]);
    await json(await login(email, password), 200);

    // Um IP que erra 30 vezes, em e-mails quaisquer, fica bloqueado para todos os e-mails.
    const scanner = `scanner-${randomUUID()}`;
    for (let i = 0; i < 30; i++) {
      await json(await login(t.email(`nao-existe-${i}`), "senha-errada-123", scanner), 401);
    }
    await json(await login(email, password, scanner), 429);
    await json(await login(email, password), 200);
    await age("ip = $1", [scanner]);
    await json(await login(email, password, scanner), 200);

    // Cinco cadastros por hora a partir do mesmo IP, contando e-mail repetido.
    const crowd = `crowd-${randomUUID()}`;
    const register = (prefix) => {
      const address = t.email(prefix);
      t.track(address);
      return request("auth/register", { body: { ...person(), email: address, password }, from: crowd });
    };
    for (let i = 0; i < 4; i++) await json(await register(`massa-${i}`), 201);
    await json(await register("massa-0"), 409);
    await json(await register("massa-5"), 429);
    // Dados inválidos não chegam a contar.
    assert.equal((await request("auth/register", { body: { ...person(), email: "x", password }, from: crowd })).status, 400);
    await age("ip = $1", [crowd]);
    await json(await register("massa-6"), 201);

    // Tentativas com mais de um dia são apagadas.
    await db.query("UPDATE auth_attempts SET created_at = now() - interval '25 hours' WHERE ip = $1", [crowd]);
    await json(await login(email, password), 200);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM auth_attempts WHERE ip = $1", [crowd])).rows[0].n, 0);
  } finally {
    await t.cleanup();
  }
});
