import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { setup } from "./helpers.mjs";

test("recorrências: lançam as datas que chegaram, sem duplicar, e isolam usuários", async () => {
  const t = setup();
  const { db, request, json } = t;

  try {
    assert.equal((await request("recurrences")).status, 401);
    assert.equal((await request(`recurrences/${randomUUID()}`, { method: "DELETE" })).status, 401);

    const { cookie: a } = await t.register("rec-a");
    const { cookie: b } = await t.register("rec-b");
    const categories = await json(await request("categories", { cookie: a }), 200);
    const category = (name) => categories.find((item) => item.name === name).id;
    const [wallet] = await json(await request("accounts", { cookie: a }), 200);
    const card = await json(await request("cards", {
      cookie: a, body: { name: "Visa", limit: "1000", closingDay: 10, dueDay: 17 },
    }), 201);
    const rent = {
      type: "expense", amount: "1200", accountId: wallet.id, categoryId: category("Moradia"),
      description: "Aluguel", frequency: "monthly", startDate: "2026-01-31", endDate: "2026-04-30",
    };

    for (const body of [
      { ...rent, frequency: "daily" },
      { ...rent, startDate: undefined },
      { ...rent, endDate: "2026-01-01" },
      { ...rent, accountId: undefined },
      { ...rent, type: "income", categoryId: category("Salário"), accountId: undefined, cardId: card.id },
      { ...rent, categoryId: category("Salário") },
    ]) {
      await json(await request("recurrences", { cookie: a, body }), 400);
    }

    const created = await json(await request("recurrences", { cookie: a, body: rent }), 201);
    assert.equal(created.transactionCount, 4);
    assert.equal(created.nextDate, null);
    const dates = async (id) => (await db.query(
      `SELECT to_char(date, 'YYYY-MM-DD') AS date, invoice_month AS invoice, amount::text
       FROM transactions WHERE recurrence_id = $1 ORDER BY date`, [id],
    )).rows;
    // No mês curto, a ocorrência cai no último dia.
    assert.deepEqual((await dates(created.id)).map(({ date }) => date), [
      "2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30",
    ]);

    const weekly = await json(await request("recurrences", {
      cookie: a,
      body: { ...rent, type: "income", categoryId: category("Outras receitas"), amount: "50", frequency: "weekly",
        startDate: "2026-03-02", endDate: "2026-03-23", description: "Freela" },
    }), 201);
    assert.equal(weekly.transactionCount, 4);

    const yearly = await json(await request("recurrences", {
      cookie: a, body: { ...rent, frequency: "yearly", startDate: "2024-05-10", endDate: "", description: "IPVA" },
    }), 201);
    assert.equal(yearly.endDate, null);
    assert.deepEqual((await dates(yearly.id)).map(({ date }) => date).slice(0, 3), ["2024-05-10", "2025-05-10", "2026-05-10"]);
    assert.match(yearly.nextDate, /^\d{4}-05-10$/);

    const onCard = await json(await request("recurrences", {
      cookie: a,
      body: { ...rent, accountId: undefined, cardId: card.id, amount: "39.90", startDate: "2026-02-11",
        endDate: "2026-03-11", description: "Streaming" },
    }), 201);
    assert.deepEqual((await dates(onCard.id)).map(({ invoice }) => invoice), ["2026-03", "2026-04"]);
    assert.equal(onCard.cardName, "Visa");

    const future = await json(await request("recurrences", {
      cookie: a, body: { ...rent, startDate: "2099-01-15", endDate: null, description: "Futuro" },
    }), 201);
    assert.deepEqual([future.transactionCount, future.nextDate], [0, "2099-01-15"]);

    // Uma ocorrência excluída não volta, e novas leituras não duplicam nada.
    const [firstRent] = (await db.query(
      "SELECT id FROM transactions WHERE recurrence_id = $1 ORDER BY date LIMIT 1", [created.id],
    )).rows;
    await json(await request(`transactions/${firstRent.id}`, { method: "DELETE", cookie: a }), 204);
    await json(await request("dashboard", { cookie: a }), 200);
    const listed = await json(await request("recurrences", { cookie: a }), 200);
    assert.equal(listed.find(({ id }) => id === created.id).transactionCount, 3);
    assert.equal(listed.length, 5);
    const march = await json(await request("transactions?month=2026-03", { cookie: a }), 200);
    assert.ok(march.transactions.some(({ recurrenceId }) => recurrenceId === created.id));

    // Alterar vale para as próximas ocorrências; as já lançadas continuam.
    const edited = await json(await request(`recurrences/${created.id}`, {
      method: "PATCH", cookie: a, body: { amount: "1300", endDate: "2026-05-31" },
    }), 200);
    assert.equal(edited.amount, "1300.00");
    assert.deepEqual((await dates(created.id)).map(({ amount }) => amount), ["1200.00", "1200.00", "1200.00", "1300.00"]);
    await json(await request(`recurrences/${created.id}`, {
      method: "PATCH", cookie: a, body: { endDate: "2025-12-31" },
    }), 400);
    await json(await request(`recurrences/${created.id}`, { method: "PATCH", cookie: a, body: {} }), 400);

    // Isolamento entre usuários.
    assert.deepEqual(await json(await request("recurrences", { cookie: b }), 200), []);
    await json(await request(`recurrences/${created.id}`, { method: "PATCH", cookie: b, body: { amount: "1" } }), 404);
    await json(await request(`recurrences/${created.id}`, { method: "DELETE", cookie: b }), 404);

    await json(await request(`cards/${card.id}`, { method: "DELETE", cookie: a }), 409);
    await json(await request(`recurrences/${created.id}`, { method: "DELETE", cookie: a }), 204);
    await json(await request(`recurrences/${created.id}`, { method: "DELETE", cookie: a }), 404);
    const { rows: [kept] } = await db.query(
      "SELECT count(*)::int AS n FROM transactions WHERE description = 'Aluguel' AND recurrence_id IS NULL",
    );
    assert.equal(kept.n, 4);
  } finally {
    await t.cleanup();
  }
});
