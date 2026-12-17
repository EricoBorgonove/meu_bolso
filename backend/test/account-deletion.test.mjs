import assert from "node:assert/strict";
import { test } from "node:test";
import { password, setup } from "./helpers.mjs";

const tables = [
  "app_users", "sessions", "accounts", "categories", "credit_cards", "transactions",
  "card_payments", "transfers", "debts", "debt_payments", "recurrences", "budgets",
];

test("excluir conta: confere a senha e apaga todos os dados do usuário, só dele", async () => {
  const t = setup();
  const { db, request, json } = t;
  const remove = (cookie, body) => request("auth/me", { method: "DELETE", cookie, body });
  const counts = async (userId) => Object.fromEntries(await Promise.all(tables.map(async (table) => {
    const column = table === "app_users" ? "id" : "user_id";
    const { rows: [{ n }] } = await db.query(`SELECT count(*)::int AS n FROM ${table} WHERE ${column} = $1`, [userId]);
    return [table, n];
  })));

  try {
    assert.equal((await remove(undefined, { password })).status, 401);

    const { email, userId, cookie } = await t.register("excluir");
    const { userId: otherId, cookie: other } = await t.register("excluir-outro");
    const secondDevice = (await request("auth/login", { body: { email, password } })).headers.get("set-cookie").split(";")[0];

    // Dados em todas as tabelas, com as ligações que bloqueiam exclusões (RESTRICT).
    const [wallet] = await json(await request("accounts", { cookie }), 200);
    const categories = await json(await request("categories", { cookie }), 200);
    const food = categories.find(({ name }) => name === "Alimentação").id;
    const card = await json(await request("cards", {
      cookie, body: { name: "Visa", limit: "1000", closingDay: 1, dueDay: 8 },
    }), 201);
    const purchase = await json(await request("transactions", {
      cookie, body: { type: "expense", amount: "300", date: "2026-03-10", cardId: card.id, categoryId: food, installments: 3 },
    }), 201);
    await json(await request("transactions", {
      cookie, body: { type: "expense", amount: "20", date: "2026-03-10", accountId: wallet.id, categoryId: food },
    }), 201);
    await json(await request(`cards/${card.id}/payments`, {
      cookie, body: { accountId: wallet.id, invoiceMonth: purchase.invoiceMonth, amount: "100", date: "2026-04-01" },
    }), 201);
    await json(await request("recurrences", {
      cookie, body: { type: "expense", amount: "50", accountId: wallet.id, categoryId: food, frequency: "monthly", startDate: "2026-01-05" },
    }), 201);
    const bank = await json(await request("accounts", { cookie, body: { name: "Banco", type: "checking" } }), 201);
    await json(await request("transfers", {
      cookie, body: { fromAccountId: wallet.id, toAccountId: bank.id, amount: "5", date: "2026-04-02" },
    }), 201);
    const debt = await json(await request("debts", {
      cookie, body: { name: "Empréstimo", amount: "100", startDate: "2026-01-01" },
    }), 201);
    await json(await request(`debts/${debt.id}/payments`, {
      cookie, body: { amount: "10", date: "2026-02-01", accountId: bank.id },
    }), 201);
    await json(await request("budgets", { cookie, body: { categoryId: food, month: "2026-03", limit: "500" } }), 201);
    const before = await counts(userId);
    assert.ok(Object.values(before).every((n) => n > 0), JSON.stringify(before));
    const otherBefore = await counts(otherId);

    for (const [body, status, message] of [
      [{}, 400, /senha atual/],
      [{ password: "senha-errada-123" }, 400, /incorreta/],
    ]) {
      const response = await remove(cookie, body);
      assert.equal(response.status, status);
      assert.match((await response.json()).error, message);
    }
    assert.deepEqual(await counts(userId), before);

    const deleted = await remove(cookie, { password });
    assert.equal(deleted.status, 204);
    assert.match(deleted.headers.get("set-cookie"), /mb_session=;/);
    assert.ok(Object.values(await counts(userId)).every((n) => n === 0));
    assert.deepEqual(await counts(otherId), otherBefore);

    await json(await request("dashboard", { cookie }), 401);
    await json(await request("dashboard", { cookie: secondDevice }), 401);
    await json(await request("dashboard", { cookie: other }), 200);
    await json(await request("auth/login", { body: { email, password } }), 401);
  } finally {
    await t.cleanup();
  }
});
