import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import pg from "pg";

const api = process.env.TEST_API_URL;
const database = process.env.TEST_DATABASE_URL;
const defaultCategories = [
  "income:Outras receitas", "income:Salário",
  "expense:Alimentação", "expense:Educação", "expense:Lazer", "expense:Moradia",
  "expense:Outras despesas", "expense:Saúde", "expense:Transporte",
];

test("lançamentos: criar, editar, excluir, filtrar por mês e isolar contas", async () => {
  assert.ok(api && database, "Use uma API e um PostgreSQL descartáveis para o teste.");
  const db = new pg.Pool({ connectionString: database });
  const runId = randomUUID();
  const accounts = [`tx-a-${runId}@example.com`, `tx-b-${runId}@example.com`];
  const password = "Test-only-strong-password";
  const createdAccounts = [];
  const request = (path, { method, body, cookie } = {}) => fetch(`${api}/v1/${path}`, {
    method: method ?? (body === undefined ? "GET" : "POST"),
    headers: {
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(cookie ? { cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = async (response, status) => {
    assert.equal(response.status, status, await response.clone().text());
    return response.json();
  };

  try {
    const missingId = randomUUID();
    assert.equal((await request("categories")).status, 401);
    assert.equal((await request("transactions", { body: {} })).status, 401);
    assert.equal((await request(`transactions/${missingId}`, { method: "PATCH", body: {} })).status, 401);
    assert.equal((await request(`transactions/${missingId}`, { method: "DELETE" })).status, 401);

    const cookies = [];
    for (const email of accounts) {
      const register = await request("auth/register", { body: { email, password } });
      assert.equal(register.status, 201);
      createdAccounts.push(email);
      cookies.push(register.headers.get("set-cookie").split(";")[0]);
    }
    const [a, b] = cookies;

    const categoriesA = await json(await request("categories", { cookie: a }), 200);
    const categoriesB = await json(await request("categories", { cookie: b }), 200);
    assert.deepEqual(categoriesA.map(({ type, name }) => `${type}:${name}`).sort(), [...defaultCategories].sort());
    assert.equal(categoriesB.length, defaultCategories.length);
    const category = (list, name) => list.find((item) => item.name === name).id;
    const foodA = category(categoriesA, "Alimentação");
    const salaryA = category(categoriesA, "Salário");
    const foodB = category(categoriesB, "Alimentação");

    const valid = { type: "expense", amount: "45.90", date: "2026-03-15", categoryId: foodA, description: "Mercado" };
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
      { ...valid, description: "x".repeat(201) },
    ];
    for (const body of invalidBodies) {
      const result = await json(await request("transactions", { cookie: a, body }), 400);
      assert.equal(typeof result.error, "string");
    }
    assert.equal((await request("transactions?month=2026-13", { cookie: a })).status, 400);

    const created = await json(await request("transactions", { cookie: a, body: valid }), 201);
    assert.deepEqual(
      { ...created, id: undefined },
      { id: undefined, type: "expense", amount: "45.90", date: "2026-03-15", categoryId: foodA,
        categoryName: "Alimentação", categoryColor: created.categoryColor, description: "Mercado" },
    );
    const salary = await json(await request("transactions", {
      cookie: a,
      body: { type: "income", amount: 3000, date: "2026-03-05", categoryId: salaryA, description: "  " },
    }), 201);
    assert.equal(salary.amount, "3000.00");
    assert.equal(salary.description, null);
    await json(await request("transactions", {
      cookie: a, body: { ...valid, amount: "10", date: "2026-04-01", description: "Outro mês" },
    }), 201);
    const createdB = await json(await request("transactions", {
      cookie: b, body: { ...valid, categoryId: foodB, description: "Conta B" },
    }), 201);

    let march = await json(await request("transactions?month=2026-03", { cookie: a }), 200);
    assert.equal(march.monthKey, "2026-03");
    assert.equal(march.income, "3000.00");
    assert.equal(march.expense, "45.90");
    assert.equal(march.balance, "2954.10");
    assert.deepEqual(march.transactions.map(({ id }) => id), [created.id, salary.id]);

    const updated = await json(await request(`transactions/${created.id}`, {
      method: "PATCH", cookie: a, body: { amount: "50", description: "Feira" },
    }), 200);
    assert.equal(updated.amount, "50.00");
    assert.equal(updated.description, "Feira");
    assert.equal(updated.categoryId, foodA);
    await json(await request(`transactions/${created.id}`, {
      method: "PATCH", cookie: a, body: { type: "income" },
    }), 400);
    await json(await request(`transactions/${created.id}`, {
      method: "PATCH", cookie: a, body: { categoryId: foodB },
    }), 400);
    await json(await request(`transactions/${created.id}`, { method: "PATCH", cookie: a, body: {} }), 400);
    const switched = await json(await request(`transactions/${created.id}`, {
      method: "PATCH", cookie: a, body: { type: "income", categoryId: salaryA, date: "2026-03-20" },
    }), 200);
    assert.equal(switched.type, "income");
    assert.equal(switched.date, "2026-03-20");

    // A conta B não enxerga, altera nem exclui lançamentos da conta A.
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

    assert.equal((await request(`transactions/${created.id}`, { method: "DELETE", cookie: a })).status, 204);
    await json(await request(`transactions/${created.id}`, { method: "DELETE", cookie: a }), 404);
    await json(await request("transactions/abc", { method: "DELETE", cookie: a }), 404);
    march = await json(await request("transactions?month=2026-03", { cookie: a }), 200);
    assert.deepEqual(march.transactions.map(({ id }) => id), [salary.id]);

    const { rows: [counts] } = await db.query(`
      SELECT count(*) FILTER (WHERE u.email = $1)::int AS a, count(*) FILTER (WHERE u.email = $2)::int AS b
      FROM transactions t JOIN app_users u ON u.id = t.user_id
    `, accounts);
    assert.deepEqual(counts, { a: 2, b: 1 });
  } finally {
    try {
      if (createdAccounts.length) {
        await db.query("DELETE FROM app_users WHERE email = ANY($1)", [createdAccounts]);
      }
    } finally {
      await db.end();
    }
  }
});
