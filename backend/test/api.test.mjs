import assert from "node:assert/strict";
import { test } from "node:test";
import { password, person, setup } from "./helpers.mjs";

test("autenticação e dados financeiros são isolados por conta", async () => {
  const t = setup();
  const { db, request, json } = t;

  try {
    assert.equal((await request("dashboard")).status, 401);
    assert.equal((await request("auth/register", { body: { email: "inválido", password } })).status, 400);
    const weakEmail = t.email("weak");
    for (const [weak, message] of [
      ["curta1234", /pelo menos 10/],
      ["1234567890", /fácil de adivinhar/],
      ["Senha@2024!", /fácil de adivinhar/],
      ["Flamengo#12345", /fácil de adivinhar/],
      ["aaaaaaaaaaaa", /fácil de adivinhar/],
      ["98765432109!@#", /fácil de adivinhar/],
      [`${weakEmail.split("@")[0]}-x`, /e-mail/],
      ["ç".repeat(37), /72 bytes/],
    ]) {
      const response = await request("auth/register", { body: { ...person(), email: weakEmail, password: weak } });
      assert.equal(response.status, 400, weak);
      assert.match((await response.json()).error, message, weak);
    }
    const registered = [await t.register("a"), await t.register("b")];
    const emails = registered.map(({ email }) => email);
    assert.match(
      (await request("auth/login", { body: { email: emails[0], password } })).headers.get("set-cookie"),
      /HttpOnly/,
    );
    assert.equal((await request("auth/login", { body: { email: emails[0], password: "wrong" } })).status, 401);
    const logins = await Promise.all(emails.map((email) => request("auth/login", { body: { email, password } })));
    for (const login of logins) assert.equal(login.status, 200);
    const cookies = logins.map((login) => login.headers.get("set-cookie").split(";")[0]);
    const users = await Promise.all(cookies.map(async (cookie) => json(await request("auth/session", { cookie }), 200)));
    assert.deepEqual(users.map(({ email }) => email), emails);

    const { monthKey, balance } = await json(await request("dashboard", { cookie: cookies[0] }), 200);
    assert.equal(balance, "0.00");
    const date = `${monthKey}-01`;
    const wallet = async (userId) => (
      await db.query("SELECT id FROM accounts WHERE user_id = $1 AND name = 'Carteira'", [userId])
    ).rows[0].id;
    const [walletA, walletB] = [await wallet(users[0].userId), await wallet(users[1].userId)];
    const category = await db.query(
      "INSERT INTO categories (user_id, name, type) VALUES ($1, 'Mercado', 'expense') RETURNING id",
      [users[0].userId],
    );
    const categoryId = category.rows[0].id;
    await assert.rejects(
      db.query(`INSERT INTO transactions (user_id, account_id, category_id, amount, date, type)
                VALUES ($1,$2,$3,9,$4,'expense')`, [users[1].userId, walletB, categoryId, date]),
      { code: "23503" },
    );
    await assert.rejects(
      db.query(`INSERT INTO transactions (user_id, account_id, amount, date, type)
                VALUES ($1,$2,9,$3,'expense')`, [users[1].userId, walletA, date]),
      { code: "23503" },
    );
    await db.query(`INSERT INTO transactions (user_id, account_id, category_id, amount, date, type, description)
      VALUES ($1,$3,$5,12.34,$6::date,'expense','compra A'),
             ($1,$3,$5,0.66,$6::date,'expense','compra A2'),
             ($1,$3,NULL,5,$6::date - 1,'income','receita mês anterior'),
             ($2,$4,NULL,81.50,$6::date,'income','receita B')`,
    [users[0].userId, users[1].userId, walletA, walletB, categoryId, date]);
    await db.query("INSERT INTO budgets (user_id, category_id, limit_amount, month) VALUES ($1,$2,40,$3)", [users[0].userId, categoryId, monthKey]);

    const [a, b] = await Promise.all(cookies.map(async (cookie) => {
      const results = await Promise.all(["dashboard", "transactions", "budgets"].map(async (path) => {
        const response = await request(path, { cookie });
        assert.match(response.headers.get("cache-control"), /no-store/);
        return json(response, 200);
      }));
      return { dashboard: results[0], transactions: results[1], budgets: results[2] };
    }));
    assert.equal(a.dashboard.balance, "-8.00");
    assert.equal(a.dashboard.monthExpense, "13.00");
    assert.equal(a.dashboard.monthIncome, "0.00");
    assert.equal(a.dashboard.monthlyBars.at(-2).income, "5.00");
    assert.equal(a.dashboard.currentMonthKey, monthKey);

    // Mês escolhido: os números do mês e os gráficos mudam; o saldo continua o de hoje.
    const [year, month] = monthKey.split("-").map(Number);
    const previous = month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`;
    const past = await json(await request(`dashboard?month=${previous}`, { cookie: cookies[0] }), 200);
    assert.equal(past.monthKey, previous);
    assert.equal(past.currentMonthKey, monthKey);
    assert.equal(past.monthIncome, "5.00");
    assert.equal(past.monthExpense, "0.00");
    assert.equal(past.balance, "-8.00");
    assert.equal(past.monthlyBars.at(-1).key, previous);
    assert.deepEqual(past.categoryExpenses, []);
    assert.equal((await request("dashboard?month=2026-13", { cookie: cookies[0] })).status, 400);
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
    await t.cleanup();
  }
});
