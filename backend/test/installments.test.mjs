import assert from "node:assert/strict";
import { test } from "node:test";
import { setup } from "./helpers.mjs";

test("parcelamento: divide o total em parcelas mensais, em faturas seguidas, e exclui o grupo", async () => {
  const t = setup();
  const { request, json } = t;

  try {
    const { cookie: a } = await t.register("inst-a");
    const { cookie: b } = await t.register("inst-b");
    const categories = await json(await request("categories", { cookie: a }), 200);
    const category = (name) => categories.find((item) => item.name === name).id;
    const [wallet] = await json(await request("accounts", { cookie: a }), 200);
    const card = await json(await request("cards", {
      cookie: a, body: { name: "Visa", limit: "1000", closingDay: 10, dueDay: 17 },
    }), 201);
    const purchase = {
      type: "expense", amount: "100", date: "2026-01-31", cardId: card.id,
      categoryId: category("Lazer"), description: "Televisão",
    };

    for (const body of [
      { ...purchase, installments: 0 },
      { ...purchase, installments: 73 },
      { ...purchase, installments: "2x" },
      { ...purchase, installments: 1.5 },
      { ...purchase, amount: "0.02", installments: 3 },
      { ...purchase, type: "income", categoryId: category("Salário"), cardId: undefined, accountId: wallet.id, installments: 2 },
    ]) {
      await json(await request("transactions", { cookie: a, body }), 400);
    }

    // 100,00 em 3x: a sobra de um centavo fica na primeira parcela.
    const first = await json(await request("transactions", { cookie: a, body: { ...purchase, installments: "3" } }), 201);
    assert.equal(first.installmentNumber, 1);
    assert.equal(first.installmentCount, 3);
    assert.equal(first.amount, "33.34");
    assert.equal(first.invoiceMonth, "2026-02");

    const { rows } = await t.db.query(`
      SELECT installment_number AS n, amount::text, to_char(date, 'YYYY-MM-DD') AS date, invoice_month AS invoice
      FROM transactions WHERE installment_group = $1 ORDER BY installment_number
    `, [first.installmentGroup]);
    assert.deepEqual(rows, [
      { n: 1, amount: "33.34", date: "2026-01-31", invoice: "2026-02" },
      { n: 2, amount: "33.33", date: "2026-02-28", invoice: "2026-03" },
      { n: 3, amount: "33.33", date: "2026-03-31", invoice: "2026-04" },
    ]);

    // O limite é tomado pelo total; cada fatura recebe a sua parcela.
    const [listed] = await json(await request("cards", { cookie: a }), 200);
    assert.equal(listed.used, "100.00");
    const april = await json(await request(`cards/${card.id}/invoice?month=2026-04`, { cookie: a }), 200);
    assert.deepEqual(april.transactions.map(({ installmentNumber, amount }) => [installmentNumber, amount]), [[3, "33.33"]]);

    // Parcelado também numa conta, e à vista continua sem grupo.
    const onAccount = await json(await request("transactions", {
      cookie: a, body: { ...purchase, cardId: undefined, accountId: wallet.id, installments: 2, amount: "50" },
    }), 201);
    assert.equal(onAccount.installmentCount, 2);
    const single = await json(await request("transactions", { cookie: a, body: { ...purchase, installments: 1 } }), 201);
    assert.equal(single.installmentGroup, null);

    // Editar uma parcela altera só ela; excluir com scope=installments remove o grupo inteiro.
    const second = (await json(await request(`transactions?month=2026-02&card=${card.id}`, { cookie: a }), 200))
      .transactions.find(({ installmentNumber }) => installmentNumber === 2);
    const edited = await json(await request(`transactions/${second.id}`, {
      method: "PATCH", cookie: a, body: { description: "TV" },
    }), 200);
    assert.equal(edited.description, "TV");
    assert.equal(edited.installmentCount, 3);

    await json(await request(`transactions/${first.id}?scope=installments`, { method: "DELETE", cookie: b }), 404);
    await json(await request(`transactions/${first.id}?scope=installments`, { method: "DELETE", cookie: a }), 204);
    const { rowCount } = await t.db.query("SELECT 1 FROM transactions WHERE installment_group = $1", [first.installmentGroup]);
    assert.equal(rowCount, 0);
    await json(await request(`transactions/${onAccount.id}`, { method: "DELETE", cookie: a }), 204);
    const { rowCount: left } = await t.db.query(
      "SELECT 1 FROM transactions WHERE installment_group = $1", [onAccount.installmentGroup],
    );
    assert.equal(left, 1);
  } finally {
    await t.cleanup();
  }
});
