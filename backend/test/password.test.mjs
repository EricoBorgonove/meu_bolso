import assert from "node:assert/strict";
import { test } from "node:test";
import { password, setup } from "./helpers.mjs";

test("troca de senha: confere a atual, aplica as regras e desconecta os outros aparelhos", async () => {
  const t = setup();
  const { request, json } = t;
  const change = (cookie, body) => request("auth/password", { cookie, body });
  const newPassword = "outra frase bem comprida";

  try {
    assert.equal((await change(undefined, { currentPassword: password, newPassword })).status, 401);

    const { email, cookie } = await t.register("senha");
    const login = (pass) => request("auth/login", { body: { email, password: pass } });
    const otherDevice = (await login(password)).headers.get("set-cookie").split(";")[0];

    for (const [body, message] of [
      [{ newPassword }, /senha atual/],
      [{ currentPassword: "errada-mas-longa", newPassword }, /incorreta/],
      [{ currentPassword: password, newPassword: "curta" }, /pelo menos 10/],
      [{ currentPassword: password, newPassword: "1234567890" }, /fácil de adivinhar/],
      [{ currentPassword: password }, /pelo menos 10/],
      [{ currentPassword: password, newPassword: password }, /diferente da atual/],
    ]) {
      const response = await change(cookie, body);
      assert.equal(response.status, 400, JSON.stringify(body));
      assert.match((await response.json()).error, message);
    }
    await json(await request("dashboard", { cookie: otherDevice }), 200);

    await json(await change(cookie, { currentPassword: password, newPassword }), 204);
    await json(await request("dashboard", { cookie }), 200);
    await json(await request("dashboard", { cookie: otherDevice }), 401);
    await json(await login(password), 401);
    await json(await login(newPassword), 200);

    // Errar a senha atual conta no limite de tentativas do e-mail.
    const { cookie: victim } = await t.register("senha-limite");
    for (let i = 0; i < 8; i++) {
      await json(await change(victim, { currentPassword: "errada-mas-longa", newPassword }), 400);
    }
    const blocked = await change(victim, { currentPassword: password, newPassword });
    assert.equal(blocked.status, 429);
    assert.match((await blocked.json()).error, /Muitas tentativas/);
  } finally {
    await t.cleanup();
  }
});
