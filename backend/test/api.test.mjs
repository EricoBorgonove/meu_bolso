import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import pg from "pg";

const api = process.env.TEST_API_URL;
const database = process.env.TEST_DATABASE_URL;

test("autenticação e dados financeiros são isolados por conta", async () => {
  assert.ok(api && database, "Use uma API e um PostgreSQL descartáveis para o teste.");
  const db = new pg.Pool({ connectionString: database });
  const runId = randomUUID();
  const accounts = [`a-${runId}@example.com`, `b-${runId}@example.com`];
  const password = "Test-only-strong-password";
  const createdAccounts = [];
  const request = (path, { body, cookie } = {}) => fetch(`${api}/v1/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(cookie ? { cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  try {
    assert.equal((await request("dashboard")).status, 401);
    assert.equal((await request("auth/register", { body: { email: "inválido", password } })).status, 400);
    for (const email of accounts) {
      const register = await request("auth/register", { body: { email, password } });
      assert.equal(register.status, 201);
      createdAccounts.push(email);
      assert.match(register.headers.get("set-cookie"), /HttpOnly/);
    }
    assert.equal((await request("auth/login", { body: { email: accounts[0], password: "wrong" } })).status, 401);
    const logins = await Promise.all(accounts.map((email) => request("auth/login", { body: { email, password } })));
    for (const login of logins) assert.equal(login.status, 200);
    const cookies = logins.map((login) => login.headers.get("set-cookie").split(";")[0]);
    const users = await Promise.all(cookies.map(async (cookie) => {
      const result = await request("auth/session", { cookie });
      assert.equal(result.status, 200);
      return result.json();
    }));
    assert.deepEqual(users.map(({ email }) => email), accounts);

    const emptyDashboard = await request("dashboard", { cookie: cookies[0] });
    assert.equal(emptyDashboard.status, 200);
    const { monthKey, balance } = await emptyDashboard.json();
    assert.equal(balance, "0.00");
    const date = `${monthKey}-01`;
    const category = await db.query("INSERT INTO categories (user_id, name, type) VALUES ($1, 'Mercado', 'expense') RETURNING id", [users[0].userId]);
    const categoryId = category.rows[0].id;
    await assert.rejects(
      db.query("INSERT INTO transactions (user_id, category_id, amount, date, type) VALUES ($1,$2,9,$3,'expense')", [users[1].userId, categoryId, date]),
      { code: "23503" },
    );
    await db.query(`INSERT INTO transactions (user_id, category_id, amount, date, type, description)
      VALUES ($1,$3,12.34,$4::date,'expense','compra A'),
             ($1,$3,0.66,$4::date,'expense','compra A2'),
             ($1,NULL,5,$4::date - 1,'income','receita mês anterior'),
             ($2,NULL,81.50,$4::date,'income','receita B')`, [users[0].userId, users[1].userId, categoryId, date]);
    await db.query("INSERT INTO budgets (user_id, category_id, limit_amount, month) VALUES ($1,$2,40,$3)", [users[0].userId, categoryId, monthKey]);

    const [a, b] = await Promise.all(cookies.map(async (cookie) => {
      const results = await Promise.all(["dashboard", "transactions", "budgets"].map(async (path) => {
        const response = await request(path, { cookie });
        assert.equal(response.status, 200);
        assert.match(response.headers.get("cache-control"), /no-store/);
        return response.json();
      }));
      return { dashboard: results[0], transactions: results[1], budgets: results[2] };
    }));
    assert.equal(a.dashboard.balance, "-8.00");
    assert.equal(a.dashboard.monthExpense, "13.00");
    assert.equal(a.dashboard.monthIncome, "0.00");
    assert.equal(a.dashboard.monthlyBars.at(-2).income, "5.00");
    assert.equal(a.transactions.monthKey, monthKey);
    assert.deepEqual(a.transactions.transactions.map(({ description }) => description).sort(), ["compra A", "compra A2"]);
    assert.equal(a.budgets.budgets[0].spent, "13.00");
    assert.equal(b.dashboard.balance, "81.50");
    assert.deepEqual(b.transactions.transactions.map(({ description }) => description), ["receita B"]);
    assert.deepEqual(b.budgets.budgets, []);
    const logout = await request("auth/logout", { cookie: cookies[0], body: {} });
    assert.equal(logout.status, 204);
    assert.match(logout.headers.get("set-cookie"), /mb_session=;/);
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
