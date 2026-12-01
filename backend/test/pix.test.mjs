import assert from "node:assert/strict";
import { test } from "node:test";
import { setup } from "./helpers.mjs";

test("pix: lançamento em conta e Pix recorrente com favorecido e chave", async () => {
  const t = setup();
  const { db, request, json } = t;

  try {
    const { cookie: a } = await t.register("pix-a");
    const { cookie: b } = await t.register("pix-b");
    const categories = await json(await request("categories", { cookie: a }), 200);
    const category = (name) => categories.find((item) => item.name === name).id;
    const [wallet] = await json(await request("accounts", { cookie: a }), 200);
    const card = await json(await request("cards", {
      cookie: a, body: { name: "Visa", limit: "1000", closingDay: 10, dueDay: 17 },
    }), 201);
    const payment = {
      type: "expense", amount: "80", date: "2026-03-10", accountId: wallet.id,
      categoryId: category("Outras despesas"), method: "pix",
    };

    // Pix só em conta, e só a forma "pix".
    await json(await request("transactions", { cookie: a, body: { ...payment, method: "ted" } }), 400);
    await json(await request("transactions", {
      cookie: a, body: { ...payment, accountId: undefined, cardId: card.id },
    }), 400);
    const single = await json(await request("transactions", { cookie: a, body: payment }), 201);
    assert.equal(single.method, "pix");
    await json(await request(`transactions/${single.id}`, {
      method: "PATCH", cookie: a, body: { cardId: card.id },
    }), 400);
    const cleared = await json(await request(`transactions/${single.id}`, {
      method: "PATCH", cookie: a, body: { method: "" },
    }), 200);
    assert.equal(cleared.method, null);

    const weekly = {
      type: "expense", amount: "150", accountId: wallet.id, categoryId: category("Outras despesas"),
      frequency: "weekly", startDate: "2026-03-02", endDate: "2026-03-16",
      method: "pix", pixRecipient: " Maria Diarista ", pixKey: "Maria@Example.com",
    };
    for (const body of [
      { ...weekly, pixRecipient: undefined },
      { ...weekly, pixKey: "abc" },
      { ...weekly, pixKey: "123" },
      { ...weekly, pixKey: "+1 555 123 4567" },
      { ...weekly, accountId: undefined, cardId: card.id },
      { ...weekly, method: undefined },
    ]) {
      await json(await request("recurrences", { cookie: a, body }), 400);
    }

    const created = await json(await request("recurrences", { cookie: a, body: weekly }), 201);
    assert.deepEqual(
      [created.method, created.pixRecipient, created.pixKey, created.transactionCount],
      ["pix", "Maria Diarista", "maria@example.com", 3],
    );
    const { rows } = await db.query(
      "SELECT description, method FROM transactions WHERE recurrence_id = $1 ORDER BY date", [created.id],
    );
    assert.deepEqual(rows, Array(3).fill({ description: "Pix para Maria Diarista", method: "pix" }));

    // Chaves normalizadas: CPF, CNPJ e celular viram só dígitos (o celular com +55).
    for (const [key, stored] of [
      ["123.456.789-09", "12345678909"],
      ["12.345.678/0001-95", "12345678000195"],
      ["+55 (11) 91234-5678", "+5511912345678"],
      ["7D9F0335-8DCC-4054-9BF9-0DBD61D36906", "7d9f0335-8dcc-4054-9bf9-0dbd61d36906"],
    ]) {
      const edited = await json(await request(`recurrences/${created.id}`, {
        method: "PATCH", cookie: a, body: { pixKey: key },
      }), 200);
      assert.equal(edited.pixKey, stored);
    }
    const income = await json(await request("recurrences", {
      cookie: a,
      body: { ...weekly, type: "income", categoryId: category("Outras receitas"), pixRecipient: "Inquilino", pixKey: "",
        frequency: "monthly", startDate: "2026-04-05", endDate: "2026-04-05", amount: "900" },
    }), 201);
    assert.equal(income.pixKey, null);
    const { rows: [received] } = await db.query(
      "SELECT description FROM transactions WHERE recurrence_id = $1", [income.id],
    );
    assert.equal(received.description, "Pix de Inquilino");

    await json(await request(`recurrences/${created.id}`, {
      method: "PATCH", cookie: a, body: { pixRecipient: "" },
    }), 400);
    await json(await request(`recurrences/${created.id}`, {
      method: "PATCH", cookie: a, body: { accountId: undefined, cardId: card.id },
    }), 400);

    const other = await json(await request("recurrences", {
      cookie: a, body: { ...weekly, method: undefined, pixRecipient: undefined, pixKey: undefined, startDate: "2099-01-01", endDate: null },
    }), 201);
    await json(await request(`recurrences/${other.id}`, {
      method: "PATCH", cookie: a, body: { pixRecipient: "Alguém" },
    }), 400);

    assert.deepEqual(await json(await request("recurrences", { cookie: b }), 200), []);
    await json(await request(`recurrences/${created.id}`, { method: "PATCH", cookie: b, body: { pixKey: "" } }), 404);
  } finally {
    await t.cleanup();
  }
});
