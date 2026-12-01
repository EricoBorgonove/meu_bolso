import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { setup } from "./helpers.mjs";

test("orçamentos: definir teto por categoria e mês, copiar, editar, excluir e isolar usuários", async () => {
  const t = setup();
  const { request, json } = t;

  try {
    assert.equal((await request("budgets", { body: {} })).status, 401);
    assert.equal((await request(`budgets/${randomUUID()}`, { method: "PATCH", body: {} })).status, 401);
    assert.equal((await request(`budgets/${randomUUID()}`, { method: "DELETE" })).status, 401);

    const { cookie: a } = await t.register("bud-a");
    const { cookie: b } = await t.register("bud-b");
    const categories = await json(await request("categories", { cookie: a }), 200);
    const category = (name) => categories.find((item) => item.name === name).id;
    const food = category("Alimentação");
    const foodB = (await json(await request("categories", { cookie: b }), 200))
      .find(({ name }) => name === "Alimentação").id;

    const valid = { categoryId: food, month: "2026-05", limit: "800" };
    for (const body of [
      { ...valid, categoryId: category("Salário") },
      { ...valid, categoryId: foodB },
      { ...valid, month: "2026-13" },
      { ...valid, month: undefined },
      { ...valid, limit: "0" },
    ]) {
      await json(await request("budgets", { cookie: a, body }), 400);
    }
    assert.equal((await request("budgets?month=maio", { cookie: a })).status, 400);

    const created = await json(await request("budgets", { cookie: a, body: valid }), 201);
    assert.equal(created.monthKey, "2026-05");
    assert.equal(created.previousMonthCount, 0);
    const [budget] = created.budgets;
    assert.deepEqual({ ...budget, id: undefined, color: undefined }, {
      id: undefined, categoryId: food, name: "Alimentação", color: undefined, limit: "800.00", spent: "0.00",
    });
    await json(await request("budgets", { cookie: a, body: { ...valid, limit: "1" } }), 409);

    // O gasto soma despesas da categoria no mês, de contas e de cartões.
    const [wallet] = await json(await request("accounts", { cookie: a }), 200);
    const card = await json(await request("cards", {
      cookie: a, body: { name: "Visa", limit: "1000", closingDay: 1, dueDay: 8 },
    }), 201);
    for (const source of [{ accountId: wallet.id }, { cardId: card.id }]) {
      await json(await request("transactions", {
        cookie: a, body: { type: "expense", amount: "450", date: "2026-05-20", categoryId: food, ...source },
      }), 201);
    }
    const may = await json(await request("budgets?month=2026-05", { cookie: a }), 200);
    assert.equal(may.budgets[0].spent, "900.00");

    const edited = await json(await request(`budgets/${budget.id}`, {
      method: "PATCH", cookie: a, body: { limit: "1000.50" },
    }), 200);
    assert.equal(edited.budgets[0].limit, "1000.50");
    await json(await request(`budgets/${budget.id}`, { method: "PATCH", cookie: a, body: {} }), 400);

    const june = await json(await request("budgets?month=2026-06", { cookie: a }), 200);
    assert.deepEqual([june.budgets, june.previousMonthCount], [[], 1]);
    const copied = await json(await request("budgets/copy", { cookie: a, body: { month: "2026-06" } }), 200);
    assert.deepEqual(copied.budgets.map(({ name, limit, spent }) => [name, limit, spent]), [
      ["Alimentação", "1000.50", "0.00"],
    ]);
    const again = await json(await request("budgets/copy", { cookie: a, body: { month: "2026-06" } }), 200);
    assert.equal(again.budgets.length, 1);
    await json(await request("budgets/copy", { cookie: a, body: {} }), 400);

    // O usuário B não vê, altera nem exclui orçamentos do usuário A.
    const mayB = await json(await request("budgets?month=2026-05", { cookie: b }), 200);
    assert.deepEqual(mayB.budgets, []);
    await json(await request(`budgets/${budget.id}`, { method: "PATCH", cookie: b, body: { limit: "1" } }), 404);
    await json(await request(`budgets/${budget.id}`, { method: "DELETE", cookie: b }), 404);

    await json(await request(`budgets/${budget.id}`, { method: "DELETE", cookie: a }), 204);
    await json(await request(`budgets/${budget.id}`, { method: "DELETE", cookie: a }), 404);
    await json(await request("budgets/abc", { method: "DELETE", cookie: a }), 404);
    assert.deepEqual((await json(await request("budgets?month=2026-05", { cookie: a }), 200)).budgets, []);
  } finally {
    await t.cleanup();
  }
});
