import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { setup } from "./helpers.mjs";

test("dívidas: criar, pagar, quitar, não somar no total e isolar usuários", async () => {
  const t = setup();
  const { request, json } = t;

  try {
    assert.equal((await request("debts")).status, 401);
    const { cookie: a } = await t.register("divida-a");
    const { cookie: b } = await t.register("divida-b");
    const [wallet] = await json(await request("accounts", { cookie: a }), 200);
    await json(await request(`accounts/${wallet.id}`, { method: "PATCH", cookie: a, body: { initialBalance: "1000" } }), 200);
    const [otherWallet] = await json(await request("accounts", { cookie: b }), 200);
    const total = async () => (await json(await request("dashboard", { cookie: a }), 200)).balance;

    for (const [body, message] of [
      [{ amount: "100", startDate: "2026-01-01" }, /nome/],
      [{ name: "X", amount: "0", startDate: "2026-01-01" }, /maior que zero/],
      [{ name: "X", amount: "10", startDate: "2026-02-30" }, /data/],
      [{ name: "X", creditor: "y".repeat(61), amount: "10", startDate: "2026-01-01" }, /60/],
    ]) {
      const response = await request("debts", { cookie: a, body });
      assert.equal(response.status, 400, JSON.stringify(body));
      assert.match((await response.json()).error, message);
    }

    const loan = await json(await request("debts", {
      cookie: a, body: { name: "Empréstimo", creditor: "Banco X", amount: "600", startDate: "2026-01-10" },
    }), 201);
    assert.deepEqual({ ...loan, id: undefined }, {
      id: undefined, name: "Empréstimo", creditor: "Banco X", amount: "600.00", startDate: "2026-01-10",
      paid: "0.00", remaining: "600.00", paymentCount: 0,
    });
    await json(await request("debts", { cookie: a, body: { name: "empréstimo", amount: "1", startDate: "2026-01-01" } }), 409);
    // A dívida não entra no saldo total.
    assert.equal(await total(), "1000.00");

    const pay = (body, cookie = a, id = loan.id) => request(`debts/${id}/payments`, { cookie, body });
    const fromWallet = await json(await pay({ amount: "200", date: "2026-02-10", accountId: wallet.id }), 201);
    assert.equal(fromWallet.accountName, "Carteira");
    assert.equal(fromWallet.debtName, "Empréstimo");
    await json(await pay({ amount: "100", date: "2026-03-10" }), 201);
    await json(await pay({ amount: "1", date: "2026-03-10", accountId: otherWallet.id }), 400);
    await json(await pay({ amount: "1", date: "2026-03-10" }, b), 404);
    const tooMuch = await pay({ amount: "300.01", date: "2026-03-11" });
    assert.equal(tooMuch.status, 400);
    assert.match((await tooMuch.json()).error, /passa do que falta/);

    // O pagamento com conta sai do saldo dela (e do total); sem conta, só abate a dívida.
    const [walletNow] = await json(await request("accounts", { cookie: a }), 200);
    assert.equal(walletNow.balance, "800.00");
    assert.equal(await total(), "800.00");
    let [listed] = await json(await request("debts", { cookie: a }), 200);
    assert.equal(listed.paid, "300.00");
    assert.equal(listed.remaining, "300.00");
    assert.deepEqual(listed.payments.map(({ amount }) => amount), ["100.00", "200.00"]);

    // Extrato: aparece no mês, não conta como despesa, segue o filtro de conta.
    const feb = await json(await request("transactions?month=2026-02", { cookie: a }), 200);
    assert.deepEqual(feb.debtPayments.map(({ amount }) => amount), ["200.00"]);
    assert.equal(feb.expense, "0.00");
    const march = await json(await request(`transactions?month=2026-03&account=${wallet.id}`, { cookie: a }), 200);
    assert.deepEqual(march.debtPayments, []);

    // Editar: não deixa o total ficar abaixo do já pago.
    const shrink = await request(`debts/${loan.id}`, {
      method: "PATCH", cookie: a, body: { name: "Empréstimo", amount: "299", startDate: "2026-01-10" },
    });
    assert.equal(shrink.status, 400);
    const edited = await json(await request(`debts/${loan.id}`, {
      method: "PATCH", cookie: a, body: { name: "Empréstimo pessoal", amount: "650", startDate: "2026-01-10" },
    }), 200);
    assert.equal(edited.creditor, null);
    assert.equal(edited.remaining, "350.00");
    await json(await pay({ amount: "350", date: "2026-04-10" }), 201);
    [listed] = await json(await request("debts", { cookie: a }), 200);
    assert.equal(listed.remaining, "0.00");

    // Outro usuário não vê nem mexe.
    assert.deepEqual(await json(await request("debts", { cookie: b }), 200), []);
    await json(await request(`debts/${loan.id}`, { method: "DELETE", cookie: b }), 404);
    await json(await request(`debts/${loan.id}/payments/${fromWallet.id}`, { method: "DELETE", cookie: b }), 404);

    // Conta com pagamento de dívida não pode ser excluída; dívida com pagamentos também não.
    await json(await request(`accounts/${wallet.id}`, { method: "DELETE", cookie: a }), 409);
    const blocked = await request(`debts/${loan.id}`, { method: "DELETE", cookie: a });
    assert.equal(blocked.status, 409);
    assert.match((await blocked.json()).error, /pagamentos/);
    for (const payment of listed.payments) {
      await json(await request(`debts/${loan.id}/payments/${payment.id}`, { method: "DELETE", cookie: a }), 204);
    }
    await json(await request(`debts/${loan.id}/payments/${randomUUID()}`, { method: "DELETE", cookie: a }), 404);
    await json(await request(`debts/${loan.id}`, { method: "DELETE", cookie: a }), 204);
    assert.equal(await total(), "1000.00");
  } finally {
    await t.cleanup();
  }
});

test("contas fora do total: o saldo continua na conta, mas não soma no total", async () => {
  const t = setup();
  const { request, json } = t;

  try {
    const { cookie } = await t.register("fora-total");
    const [wallet] = await json(await request("accounts", { cookie }), 200);
    assert.equal(wallet.includeInTotal, true);
    await json(await request(`accounts/${wallet.id}`, { method: "PATCH", cookie, body: { initialBalance: "500" } }), 200);
    const reserve = await json(await request("accounts", {
      cookie, body: { name: "Reserva da mãe", type: "savings", initialBalance: "300", includeInTotal: false },
    }), 201);
    assert.equal(reserve.includeInTotal, false);
    await json(await request("accounts", { cookie, body: { name: "X", type: "other", includeInTotal: "não" } }), 400);
    const total = async () => (await json(await request("dashboard", { cookie }), 200)).balance;
    assert.equal(await total(), "500.00");

    // Transferir para a conta fora do total tira do total; o saldo dela sobe.
    await json(await request("transfers", {
      cookie, body: { fromAccountId: wallet.id, toAccountId: reserve.id, amount: "120", date: "2026-05-01" },
    }), 201);
    assert.equal(await total(), "380.00");
    const reserveNow = (await json(await request("accounts", { cookie }), 200)).find(({ id }) => id === reserve.id);
    assert.equal(reserveNow.balance, "420.00");

    // Voltar a somar inclui o saldo dela.
    const included = await json(await request(`accounts/${reserve.id}`, {
      method: "PATCH", cookie, body: { includeInTotal: true },
    }), 200);
    assert.equal(included.includeInTotal, true);
    assert.equal(included.name, "Reserva da mãe");
    assert.equal(await total(), "800.00");
  } finally {
    await t.cleanup();
  }
});
