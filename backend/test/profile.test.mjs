import assert from "node:assert/strict";
import { test } from "node:test";
import { password, setup } from "./helpers.mjs";

test("perfil: nome no cadastro, leitura e edição", async () => {
  const t = setup();
  const { request, json } = t;

  try {
    assert.equal((await request("auth/me")).status, 401);
    assert.equal((await request("auth/me", { method: "PATCH", body: { name: "X" } })).status, 401);

    const email = t.email("perfil");
    t.track(email);
    for (const [name, message] of [[undefined, /Informe seu nome/], ["   ", /Informe seu nome/], ["x".repeat(81), /80/]]) {
      const response = await request("auth/register", { body: { email, name, password } });
      assert.equal(response.status, 400);
      assert.match((await response.json()).error, message);
    }
    const registered = await request("auth/register", { body: { email, name: "  Maria   da  Silva ", password } });
    assert.equal(registered.status, 201);
    const cookie = registered.headers.get("set-cookie").split(";")[0];

    const me = await json(await request("auth/me", { cookie }), 200);
    assert.deepEqual({ ...me, userId: undefined, createdAt: undefined }, {
      userId: undefined, email, name: "Maria da Silva", createdAt: undefined,
    });
    assert.ok(!Number.isNaN(Date.parse(me.createdAt)));

    const edited = await json(await request("auth/me", { method: "PATCH", cookie, body: { name: "Maria" } }), 200);
    assert.equal(edited.name, "Maria");
    await json(await request("auth/me", { method: "PATCH", cookie, body: { name: "" } }), 400);
    await json(await request("auth/me", { method: "PATCH", cookie, body: {} }), 400);
    // Não é possível trocar o e-mail ou outros campos por esta rota.
    const ignored = await json(await request("auth/me", {
      method: "PATCH", cookie, body: { name: "Maria", email: "outro@example.com" },
    }), 200);
    assert.equal(ignored.email, email);
  } finally {
    await t.cleanup();
  }
});
