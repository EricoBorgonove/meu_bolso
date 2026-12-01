import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { setup } from "./helpers.mjs";

const defaultCategories = [
  "income:Outras receitas", "income:Salário",
  "expense:Alimentação", "expense:Educação", "expense:Lazer", "expense:Moradia",
  "expense:Outras despesas", "expense:Saúde", "expense:Transporte",
];

test("lançamentos: criar, editar, excluir, filtrar por mês e conta e isolar usuários", async () => {
  const t = setup();
  const { db, request, json } = t;

  try {
    const missingId = randomUUID();
    assert.equal((await request("categories")).status, 401);
    assert.equal((await request("transactions", { body: {} })).status, 401);
    assert.equal((await request(`transactions/${missingId}`, { method: "PATCH", body: {} })).status, 401);
    assert.equal((await request(`transactions/${missingId}`, { method: "DELETE" })).status, 401);

    const { cookie: a } = await t.register("tx-a");
    const { cookie: b } = await t.register("tx-b");

    const categoriesA = await json(await request("categories", { cookie: a }), 200);
    const categoriesB = await json(await request("categories", { cookie: b }), 200);
    assert.deepEqual(categoriesA.map(({ type, name }) => `${type}:${name}`).sort(), [...defaultCategories].sort());
    assert.equal(categoriesB.length, defaultCategories.length);
    const byName = (list, name) => list.find((item) => item.name === name).id;
    const foodA = byName(categoriesA, "Alimentação");
    const salaryA = byName(categoriesA, "Salário");
    const foodB = byName(categoriesB, "Alimentação");
    const [walletA] = await json(await request("accounts", { cookie: a }), 200);
    const [walletB] = await json(await request("accounts", { cookie: b }), 200);
    const bank = await json(await request("accounts", {
      cookie: a, body: { name: "Banco", type: "checking", initialBalance: "100" },
    }), 201);

    const valid = {
      type: "expense", amount: "45.90", date: "2026-03-15",
      accountId: walletA.id, categoryId: foodA, description: "Mercado",
    };
    const invalidBodies = [
      { ...valid, type: "transfer" },
      { ...valid, amount: "0" },
      { ...valid, amount: "-3" },
      { ...valid, amount: "1.999" },
      { ...valid, amount: "abc" },
      { ...valid, date: "2026-02-30" },
      { ...valid, date: "15/03/2026" },
      { ...valid, categoryId: "não-é-uuid" },
      { ...valid, categoryId: undefined },
      { ...valid, categoryId: salaryA },
      { ...valid, categoryId: foodB },
      { ...valid, accountId: undefined },
      { ...valid, accountId: walletB.id },
      { ...valid, accountId: randomUUID() },
      { ...valid, description: "x".repeat(201) },
    ];
    for (const body of invalidBodies) {
      const result = await json(await request("transactions", { cookie: a, body }), 400);
      assert.equal(typeof result.error, "string");
    }
    assert.equal((await request("transactions?month=2026-13", { cookie: a })).status, 400);
    assert.equal((await request(`transactions?account=${walletB.id}`, { cookie: a })).status, 404);

    const created = await json(await request("transactions", { cookie: a, body: valid }), 201);
    assert.deepEqual(
      { ...created, id: undefined, categoryColor: undefined },
      {
        id: undefined, type: "expense", amount: "45.90", date: "2026-03-15",
        accountId: walletA.id, accountName: "Carteira", cardId: null, cardName: null, invoiceMonth: null,
        installmentGroup: null, installmentNumber: null, installmentCount: null, recurrenceId: null, method: null,
        categoryId: foodA,
        categoryName: "Alimentação", categoryColor: undefined, description: "Mercado",
      },
    );
    const salary = await json(await request("transactions", {
      cookie: a,
      body: { ...valid, type: "income", amount: 3000, date: "2026-03-05", accountId: bank.id, categoryId: salaryA, description: "  " },
    }), 201);
    assert.equal(salary.amount, "3000.00");
    assert.equal(salary.description, null);
    assert.equal(salary.accountName, "Banco");
    await json(await request("transactions", {
      cookie: a, body: { ...valid, amount: "10", date: "2026-04-01", description: "Outro mês" },
    }), 201);
    const createdB = await json(await request("transactions", {
      cookie: b, body: { ...valid, accountId: walletB.id, categoryId: foodB, description: "Conta B" },
    }), 201);

    let march = await json(await request("transactions?month=2026-03", { cookie: a }), 200);
    assert.equal(march.monthKey, "2026-03");
    assert.equal(march.income, "3000.00");
    assert.equal(march.expense, "45.90");
    assert.equal(march.balance, "2954.10");
    assert.deepEqual(march.transactions.map(({ id }) => id), [created.id, salary.id]);
    const marchBank = await json(await request(`transactions?month=2026-03&account=${bank.id}`, { cookie: a }), 200);
    assert.deepEqual(marchBank.transactions.map(({ id }) => id), [salary.id]);
    assert.equal(marchBank.expense, "0.00");
    assert.deepEqual(marchBank.payments, []);

    const updated = await json(await request(`transactions/${created.id}`, {
      method: "PATCH", cookie: a, body: { amount: "50", description: "Feira", accountId: bank.id },
    }), 200);
    assert.equal(updated.amount, "50.00");
    assert.equal(updated.description, "Feira");
    assert.equal(updated.accountName, "Banco");
    assert.equal(updated.categoryId, foodA);
    for (const body of [{ type: "income" }, { categoryId: foodB }, { accountId: walletB.id }, {}]) {
      await json(await request(`transactions/${created.id}`, { method: "PATCH", cookie: a, body }), 400);
    }
    const switched = await json(await request(`transactions/${created.id}`, {
      method: "PATCH", cookie: a, body: { type: "income", categoryId: salaryA, date: "2026-03-20" },
    }), 200);
    assert.equal(switched.type, "income");
    assert.equal(switched.date, "2026-03-20");

    // O usuário B não enxerga, altera nem exclui lançamentos do usuário A.
    await json(await request(`transactions/${created.id}`, {
      method: "PATCH", cookie: b, body: { amount: "1" },
    }), 404);
    await json(await request(`transactions/${created.id}`, { method: "DELETE", cookie: b }), 404);
    const marchB = await json(await request("transactions?month=2026-03", { cookie: b }), 200);
    assert.deepEqual(marchB.transactions.map(({ id }) => id), [createdB.id]);
    assert.equal(marchB.income, "0.00");
    assert.equal(marchB.expense, "45.90");

    march = await json(await request("transactions?month=2026-03", { cookie: a }), 200);
    assert.equal(march.income, "3050.00");
    assert.equal(march.expense, "0.00");

    await json(await request(`transactions/${created.id}`, { method: "DELETE", cookie: a }), 204);
    await json(await request(`transactions/${created.id}`, { method: "DELETE", cookie: a }), 404);
    await json(await request("transactions/abc", { method: "DELETE", cookie: a }), 404);
    march = await json(await request("transactions?month=2026-03", { cookie: a }), 200);
    assert.deepEqual(march.transactions.map(({ id }) => id), [salary.id]);

    const { rows: [counts] } = await db.query(`
      SELECT count(*) FILTER (WHERE u.email = $1)::int AS a, count(*) FILTER (WHERE u.email = $2)::int AS b
      FROM transactions t JOIN app_users u ON u.id = t.user_id
    `, [t.email("tx-a"), t.email("tx-b")]);
    assert.deepEqual(counts, { a: 2, b: 1 });
  } finally {
    await t.cleanup();
  }
});
