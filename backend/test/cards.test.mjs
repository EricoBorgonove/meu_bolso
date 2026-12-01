import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { setup } from "./helpers.mjs";

test("cartões: compras na fatura certa, pagamento pela conta, limite e isolamento", async () => {
  const t = setup();
  const { request, json } = t;

  try {
    assert.equal((await request("cards")).status, 401);
    assert.equal((await request("cards", { body: { name: "X" } })).status, 401);
    assert.equal((await request(`cards/${randomUUID()}/invoice`)).status, 401);
    assert.equal((await request(`cards/${randomUUID()}/payments`, { body: {} })).status, 401);

    const { cookie: a } = await t.register("card-a");
    const { cookie: b } = await t.register("card-b");
    const valid = { name: "Nubank", limit: "2000", closingDay: 10, dueDay: 17 };
    for (const body of [
      { ...valid, name: " " },
      { ...valid, limit: "0" },
      { ...valid, limit: "abc" },
      { ...valid, closingDay: 0 },
      { ...valid, closingDay: 32 },
      { ...valid, dueDay: "x" },
      { ...valid, dueDay: 1.5 },
    ]) {
      await json(await request("cards", { cookie: a, body }), 400);
    }

    const card = await json(await request("cards", { cookie: a, body: { ...valid, closingDay: "10" } }), 201);
    assert.deepEqual(
      { ...card, id: undefined, currentInvoice: undefined },
      {
        id: undefined, name: "Nubank", limit: "2000.00", closingDay: 10, dueDay: 17, used: "0.00",
        available: "2000.00", currentInvoice: undefined, currentInvoiceTotal: "0.00", transactionCount: 0,
      },
    );
    assert.match(card.currentInvoice, /^\d{4}-\d{2}$/);
    await json(await request("cards", { cookie: a, body: { ...valid, name: "nubank" } }), 409);
    const cardB = await json(await request("cards", { cookie: b, body: valid }), 201);

    const categories = await json(await request("categories", { cookie: a }), 200);
    const category = (name) => categories.find((item) => item.name === name).id;
    const [wallet] = await json(await request("accounts", { cookie: a }), 200);
    const bank = await json(await request("accounts", {
      cookie: a, body: { name: "Banco", type: "checking", initialBalance: "1000" },
    }), 201);
    const purchase = { type: "expense", categoryId: category("Alimentação"), cardId: card.id };

    for (const body of [
      { ...purchase, amount: "10", date: "2026-02-10", accountId: wallet.id },
      { ...purchase, amount: "10", date: "2026-02-10", cardId: undefined },
      { ...purchase, amount: "10", date: "2026-02-10", cardId: cardB.id },
      { ...purchase, amount: "10", date: "2026-02-10", type: "income", categoryId: category("Salário") },
    ]) {
      await json(await request("transactions", { cookie: a, body }), 400);
    }

    // Fecha dia 10 e vence dia 17: até o dia 10 entra na fatura que vence em fevereiro.
    const onClosing = await json(await request("transactions", {
      cookie: a, body: { ...purchase, amount: "100", date: "2026-02-10", description: "Mercado" },
    }), 201);
    assert.equal(onClosing.cardName, "Nubank");
    assert.equal(onClosing.invoiceMonth, "2026-02");
    assert.equal(onClosing.accountId, null);
    const afterClosing = await json(await request("transactions", {
      cookie: a, body: { ...purchase, amount: "50.50", date: "2026-02-11" },
    }), 201);
    assert.equal(afterClosing.invoiceMonth, "2026-03");

    let [listed] = await json(await request("cards", { cookie: a }), 200);
    assert.equal(listed.used, "150.50");
    assert.equal(listed.available, "1849.50");
    assert.equal(listed.transactionCount, 2);

    let february = await json(await request(`cards/${card.id}/invoice?month=2026-02`, { cookie: a }), 200);
    assert.deepEqual(
      { ...february, card: undefined, transactions: undefined },
      {
        card: undefined, monthKey: "2026-02", closingDate: "2026-02-10", dueDate: "2026-02-17", status: "overdue",
        total: "100.00", paid: "0.00", remaining: "100.00", transactions: undefined, payments: [],
      },
    );
    assert.deepEqual(february.transactions.map(({ id }) => id), [onClosing.id]);
    assert.equal((await request(`cards/${card.id}/invoice?month=2026-2`, { cookie: a })).status, 400);

    // Compras no cartão contam como despesa do mês da compra, mas não mexem no saldo das contas.
    const monthAll = await json(await request("transactions?month=2026-02", { cookie: a }), 200);
    assert.equal(monthAll.expense, "150.50");
    const monthCard = await json(await request(`transactions?month=2026-02&card=${card.id}`, { cookie: a }), 200);
    assert.equal(monthCard.transactions.length, 2);
    assert.equal((await request(`transactions?card=${cardB.id}`, { cookie: a })).status, 404);
    let dashboard = await json(await request("dashboard", { cookie: a }), 200);
    assert.equal(dashboard.balance, "1000.00");

    const payment = { accountId: bank.id, invoiceMonth: "2026-02", amount: "100", date: "2026-02-15" };
    for (const body of [
      { ...payment, accountId: undefined },
      { ...payment, invoiceMonth: "fev" },
      { ...payment, amount: "0" },
      { ...payment, date: "2026-02-30" },
    ]) {
      await json(await request(`cards/${card.id}/payments`, { cookie: a, body }), 400);
    }
    const bankB = (await json(await request("accounts", { cookie: b }), 200))[0];
    await json(await request(`cards/${card.id}/payments`, { cookie: a, body: { ...payment, accountId: bankB.id } }), 400);
    await json(await request(`cards/${card.id}/payments`, { cookie: b, body: { ...payment, accountId: bankB.id } }), 404);

    const paid = await json(await request(`cards/${card.id}/payments`, { cookie: a, body: payment }), 201);
    assert.deepEqual({ ...paid, id: undefined }, {
      id: undefined, date: "2026-02-15", amount: "100.00", invoiceMonth: "2026-02",
      cardId: card.id, cardName: "Nubank", accountId: bank.id, accountName: "Banco",
    });
    february = await json(await request(`cards/${card.id}/invoice?month=2026-02`, { cookie: a }), 200);
    assert.equal(february.status, "paid");
    assert.equal(february.remaining, "0.00");
    [listed] = await json(await request("cards", { cookie: a }), 200);
    assert.equal(listed.used, "50.50");
    const bankNow = (await json(await request("accounts", { cookie: a }), 200)).find(({ id }) => id === bank.id);
    assert.equal(bankNow.balance, "900.00");
    dashboard = await json(await request("dashboard", { cookie: a }), 200);
    assert.equal(dashboard.balance, "900.00");
    const monthBank = await json(await request(`transactions?month=2026-02&account=${bank.id}`, { cookie: a }), 200);
    assert.equal(monthBank.expense, "0.00");
    assert.deepEqual(monthBank.payments.map(({ id }) => id), [paid.id]);

    // Mudar o fechamento não move compras antigas; trocar a data ou a origem recalcula a fatura.
    // Com fechamento no dia 20 e vencimento no 17, a compra de 15/01 fecha em 20/01 e vence em 17/02.
    await json(await request(`cards/${card.id}`, { method: "PATCH", cookie: a, body: { closingDay: 20 } }), 200);
    const kept = await json(await request(`transactions/${afterClosing.id}`, {
      method: "PATCH", cookie: a, body: { description: "Farmácia" },
    }), 200);
    assert.equal(kept.invoiceMonth, "2026-03");
    const moved = await json(await request(`transactions/${afterClosing.id}`, {
      method: "PATCH", cookie: a, body: { date: "2026-01-15" },
    }), 200);
    assert.equal(moved.invoiceMonth, "2026-02");
    const toAccount = await json(await request(`transactions/${afterClosing.id}`, {
      method: "PATCH", cookie: a, body: { accountId: wallet.id },
    }), 200);
    assert.deepEqual([toAccount.accountId, toAccount.cardId, toAccount.invoiceMonth], [wallet.id, null, null]);
    await json(await request(`transactions/${afterClosing.id}`, {
      method: "PATCH", cookie: a, body: { type: "income", categoryId: category("Salário"), cardId: card.id },
    }), 400);

    // Isolamento entre usuários.
    await json(await request(`cards/${card.id}/invoice`, { cookie: b }), 404);
    await json(await request(`cards/${card.id}`, { method: "PATCH", cookie: b, body: { name: "X" } }), 404);
    await json(await request(`cards/${card.id}/payments/${paid.id}`, { method: "DELETE", cookie: b }), 404);
    await json(await request(`cards/${card.id}`, { method: "DELETE", cookie: b }), 404);
    assert.ok((await json(await request("cards", { cookie: b }), 200)).every(({ id }) => id !== card.id));

    await json(await request(`cards/${card.id}`, { method: "DELETE", cookie: a }), 409);
    await json(await request(`accounts/${bank.id}`, { method: "DELETE", cookie: a }), 409);
    await json(await request(`cards/${card.id}/payments/${paid.id}`, { method: "DELETE", cookie: a }), 204);
    await json(await request(`cards/${card.id}/payments/${paid.id}`, { method: "DELETE", cookie: a }), 404);
    await json(await request(`transactions/${onClosing.id}`, { method: "DELETE", cookie: a }), 204);
    await json(await request(`cards/${card.id}`, { method: "DELETE", cookie: a }), 204);
    await json(await request(`accounts/${bank.id}`, { method: "DELETE", cookie: a }), 204);
  } finally {
    await t.cleanup();
  }
});
