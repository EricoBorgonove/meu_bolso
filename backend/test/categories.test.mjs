import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { setup } from "./helpers.mjs";

test("categorias: criar, editar, excluir e isolar usuários", async () => {
  const t = setup();
  const { db, request, json } = t;

  try {
    assert.equal((await request("categories", { body: { name: "X", type: "expense" } })).status, 401);
    assert.equal((await request(`categories/${randomUUID()}`, { method: "PATCH", body: {} })).status, 401);
    assert.equal((await request(`categories/${randomUUID()}`, { method: "DELETE" })).status, 401);

    const a = await t.register("cat-a");
    const b = await t.register("cat-b");

    for (const body of [
      { type: "expense" },
      { name: "  ", type: "expense" },
      { name: "x".repeat(41), type: "expense" },
      { name: "Pets", type: "transfer" },
      { name: "Pets", type: "expense", color: "red" },
    ]) {
      await json(await request("categories", { cookie: a.cookie, body }), 400);
    }
    await json(await request("categories", { cookie: a.cookie, body: { name: "lazer", type: "expense" } }), 409);

    const pets = await json(await request("categories", {
      cookie: a.cookie, body: { name: " Pets ", type: "expense", color: "#AA00FF" },
    }), 201);
    assert.deepEqual({ ...pets, id: undefined }, {
      id: undefined, name: "Pets", type: "expense", color: "#aa00ff", transactionCount: 0,
    });
    // O mesmo nome pode existir em outro tipo e para outro usuário.
    await json(await request("categories", { cookie: a.cookie, body: { name: "Pets", type: "income" } }), 201);
    await json(await request("categories", { cookie: b.cookie, body: { name: "Pets", type: "expense" } }), 201);

    const listed = await json(await request("categories", { cookie: a.cookie }), 200);
    assert.equal(listed.length, 11);
    assert.ok(listed.some(({ id }) => id === pets.id));
    const listedB = await json(await request("categories", { cookie: b.cookie }), 200);
    assert.ok(listedB.every(({ id }) => id !== pets.id));

    const renamed = await json(await request(`categories/${pets.id}`, {
      method: "PATCH", cookie: a.cookie, body: { name: "Animais", color: "#00aa55" },
    }), 200);
    assert.equal(renamed.name, "Animais");
    assert.equal(renamed.color, "#00aa55");
    await json(await request(`categories/${pets.id}`, { method: "PATCH", cookie: a.cookie, body: {} }), 400);
    await json(await request(`categories/${pets.id}`, {
      method: "PATCH", cookie: a.cookie, body: { name: "Saúde" },
    }), 409);
    const duplicated = await json(await request(`categories/${pets.id}`, {
      method: "PATCH", cookie: a.cookie, body: { type: "income", name: "Pets" },
    }), 409);
    assert.match(duplicated.error, /nome/);

    const [wallet] = await json(await request("accounts", { cookie: a.cookie }), 200);
    const created = await json(await request("transactions", {
      cookie: a.cookie,
      body: { type: "expense", amount: "80", date: "2026-06-01", accountId: wallet.id, categoryId: pets.id },
    }), 201);
    await db.query(
      "INSERT INTO budgets (user_id, category_id, limit_amount, month) VALUES ($1, $2, 100, '2026-06')",
      [a.userId, pets.id],
    );
    const used = (await json(await request("categories", { cookie: a.cookie }), 200)).find(({ id }) => id === pets.id);
    assert.equal(used.transactionCount, 1);
    const blocked = await json(await request(`categories/${pets.id}`, {
      method: "PATCH", cookie: a.cookie, body: { type: "income", name: "Venda de filhotes" },
    }), 409);
    assert.match(blocked.error, /tipo/);

    await json(await request(`categories/${pets.id}`, { method: "PATCH", cookie: b.cookie, body: { name: "X" } }), 404);
    await json(await request(`categories/${pets.id}`, { method: "DELETE", cookie: b.cookie }), 404);

    await json(await request(`categories/${pets.id}`, { method: "DELETE", cookie: a.cookie }), 204);
    await json(await request(`categories/${pets.id}`, { method: "DELETE", cookie: a.cookie }), 404);
    await json(await request("categories/abc", { method: "DELETE", cookie: a.cookie }), 404);
    const june = await json(await request("transactions?month=2026-06", { cookie: a.cookie }), 200);
    assert.deepEqual(
      june.transactions.map(({ id, categoryId, categoryName }) => ({ id, categoryId, categoryName })),
      [{ id: created.id, categoryId: null, categoryName: null }],
    );
    const { rowCount } = await db.query("SELECT 1 FROM budgets WHERE user_id = $1", [a.userId]);
    assert.equal(rowCount, 0);
  } finally {
    await t.cleanup();
  }
});
