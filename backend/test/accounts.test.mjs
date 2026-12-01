import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { setup } from "./helpers.mjs";

test("contas: criar, editar, excluir, calcular saldo e isolar usuários", async () => {
  const t = setup();
  const { request, json } = t;

  try {
    assert.equal((await request("accounts")).status, 401);
    assert.equal((await request("accounts", { body: { name: "X", type: "wallet" } })).status, 401);
    assert.equal((await request(`accounts/${randomUUID()}`, { method: "DELETE" })).status, 401);

    const { cookie: a } = await t.register("acc-a");
    const { cookie: b } = await t.register("acc-b");

    const initial = await json(await request("accounts", { cookie: a }), 200);
    assert.deepEqual(initial.map(({ name, type, balance }) => ({ name, type, balance })), [
      { name: "Carteira", type: "wallet", balance: "0.00" },
    ]);

    for (const body of [
      { type: "checking" },
      { name: "   ", type: "checking" },
      { name: "x".repeat(61), type: "checking" },
      { name: "Banco", type: "credit" },
      { name: "Banco", type: "checking", initialBalance: "1.234" },
      { name: "Banco", type: "checking", initialBalance: "abc" },
    ]) {
      await json(await request("accounts", { cookie: a, body }), 400);
    }

    const bank = await json(await request("accounts", {
      cookie: a, body: { name: " Banco ", type: "checking", initialBalance: "1500.25" },
    }), 201);
    assert.equal(bank.name, "Banco");
    assert.equal(bank.initialBalance, "1500.25");
    assert.equal(bank.balance, "1500.25");
    assert.equal(bank.transactionCount, 0);
    await json(await request("accounts", { cookie: a, body: { name: "banco", type: "savings" } }), 409);
    const overdraft = await json(await request("accounts", {
      cookie: a, body: { name: "Cheque especial", type: "other", initialBalance: "-200" },
    }), 201);
    assert.equal(overdraft.balance, "-200.00");
    // Outro usuário pode usar o mesmo nome.
    await json(await request("accounts", { cookie: b, body: { name: "Banco", type: "checking" } }), 201);

    const categories = await json(await request("categories", { cookie: a }), 200);
    const category = (name) => categories.find((item) => item.name === name).id;
    const post = (body) => request("transactions", { cookie: a, body: { date: "2026-05-10", accountId: bank.id, ...body } });
    await json(await post({ type: "income", amount: "100", categoryId: category("Salário") }), 201);
    await json(await post({ type: "expense", amount: "40.50", categoryId: category("Moradia") }), 201);

    const listed = await json(await request("accounts", { cookie: a }), 200);
    assert.deepEqual(listed.map(({ name }) => name), ["Banco", "Carteira", "Cheque especial"]);
    const bankNow = listed.find(({ id }) => id === bank.id);
    assert.equal(bankNow.balance, "1559.75");
    assert.equal(bankNow.transactionCount, 2);
    const dashboard = await json(await request("dashboard", { cookie: a }), 200);
    assert.equal(dashboard.balance, "1359.75");

    const renamed = await json(await request(`accounts/${bank.id}`, {
      method: "PATCH", cookie: a, body: { name: "Banco Principal", initialBalance: "0" },
    }), 200);
    assert.equal(renamed.name, "Banco Principal");
    assert.equal(renamed.type, "checking");
    assert.equal(renamed.balance, "59.50");
    await json(await request(`accounts/${bank.id}`, { method: "PATCH", cookie: a, body: {} }), 400);
    await json(await request(`accounts/${bank.id}`, { method: "PATCH", cookie: a, body: { name: "Carteira" } }), 409);

    // O usuário B não enxerga, altera nem exclui contas do usuário A.
    const listedB = await json(await request("accounts", { cookie: b }), 200);
    assert.ok(listedB.every(({ id }) => id !== bank.id));
    await json(await request(`accounts/${bank.id}`, { method: "PATCH", cookie: b, body: { name: "Invasão" } }), 404);
    await json(await request(`accounts/${bank.id}`, { method: "DELETE", cookie: b }), 404);

    await json(await request(`accounts/${bank.id}`, { method: "DELETE", cookie: a }), 409);
    await json(await request(`accounts/${overdraft.id}`, { method: "DELETE", cookie: a }), 204);
    await json(await request(`accounts/${overdraft.id}`, { method: "DELETE", cookie: a }), 404);
    await json(await request("accounts/abc", { method: "DELETE", cookie: a }), 404);
  } finally {
    await t.cleanup();
  }
});
