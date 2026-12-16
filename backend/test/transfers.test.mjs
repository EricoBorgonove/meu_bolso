import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { setup } from "./helpers.mjs";

test("transferências: movem saldo entre contas sem mudar o total e isolam usuários", async () => {
  const t = setup();
  const { request, json } = t;

  try {
    assert.equal((await request("transfers")).status, 401);
    assert.equal((await request("transfers", { body: {} })).status, 401);

    const { cookie: a } = await t.register("transf-a");
    const { cookie: b } = await t.register("transf-b");
    const [wallet] = await json(await request("accounts", { cookie: a }), 200);
    const bank = await json(await request("accounts", {
      cookie: a, body: { name: "Banco", type: "checking", initialBalance: "1000" },
    }), 201);
    const [otherWallet] = await json(await request("accounts", { cookie: b }), 200);

    const balances = async (cookie = a) => Object.fromEntries(
      (await json(await request("accounts", { cookie }), 200)).map(({ name, balance }) => [name, balance]),
    );
    const total = async () => (await json(await request("dashboard", { cookie: a }), 200)).balance;
    const totalBefore = await total();
    const post = (body, cookie = a) => request("transfers", {
      cookie, body: { fromAccountId: bank.id, toAccountId: wallet.id, amount: "250.50", date: "2026-05-10", ...body },
    });

    // Validação: mesma conta, conta de outro usuário, valor e data.
    for (const [body, message] of [
      [{ toAccountId: bank.id }, /contas diferentes/],
      [{ toAccountId: otherWallet.id }, /duas contas suas/],
      [{ fromAccountId: "x" }, /origem/],
      [{ amount: "0" }, /./],
      [{ date: "2026-13-01" }, /./],
      [{ description: "x".repeat(121) }, /120/],
    ]) {
      const response = await post(body);
      assert.equal(response.status, 400, JSON.stringify(body));
      assert.match((await response.json()).error, message);
    }
    await json(await post({}, b), 400);

    const created = await json(await post({ description: "Reserva" }), 201);
    assert.deepEqual({ ...created, id: undefined }, {
      id: undefined, date: "2026-05-10", amount: "250.50", description: "Reserva",
      fromAccountId: bank.id, fromAccountName: "Banco", toAccountId: wallet.id, toAccountName: "Carteira",
    });
    assert.deepEqual(await balances(), { Banco: "749.50", Carteira: "250.50" });
    assert.equal(await total(), totalBefore);

    // Editar troca o sentido e o valor; o saldo acompanha.
    const edited = await json(await request(`transfers/${created.id}`, {
      method: "PATCH", cookie: a,
      body: { fromAccountId: wallet.id, toAccountId: bank.id, amount: "100", date: "2026-06-02" },
    }), 200);
    assert.equal(edited.description, null);
    assert.deepEqual(await balances(), { Banco: "1100.00", Carteira: "-100.00" });
    assert.equal(await total(), totalBefore);

    // Outro usuário não vê, não edita e não apaga.
    assert.deepEqual(await json(await request("transfers", { cookie: b }), 200), []);
    await json(await request(`transfers/${created.id}`, {
      method: "PATCH", cookie: b, body: { fromAccountId: wallet.id, toAccountId: bank.id, amount: "1", date: "2026-06-02" },
    }), 400);
    await json(await request(`transfers/${created.id}`, { method: "DELETE", cookie: b }), 404);
    await json(await request(`transfers/${randomUUID()}`, { method: "DELETE", cookie: a }), 404);
    await json(await request("transfers/x", { method: "DELETE", cookie: a }), 404);

    // Lista recente, com filtro por conta.
    const savings = await json(await request("accounts", { cookie: a, body: { name: "Poupança", type: "savings" } }), 201);
    await json(await post({ toAccountId: savings.id, amount: "10", date: "2026-06-20" }), 201);
    assert.deepEqual((await json(await request("transfers", { cookie: a }), 200)).map(({ amount }) => amount), ["10.00", "100.00"]);
    assert.deepEqual((await json(await request(`transfers?account=${wallet.id}`, { cookie: a }), 200))
      .map(({ amount }) => amount), ["100.00"]);
    await json(await request("transfers?account=x", { cookie: a }), 400);

    // Extrato do mês: aparece nas duas pontas, não conta como receita nem despesa e some com filtro de cartão.
    const june = await json(await request("transactions?month=2026-06", { cookie: a }), 200);
    assert.deepEqual(june.transfers.map(({ amount }) => amount), ["10.00", "100.00"]);
    assert.equal(june.income, "0.00");
    assert.equal(june.expense, "0.00");
    const onSavings = await json(await request(`transactions?month=2026-06&account=${savings.id}`, { cookie: a }), 200);
    assert.deepEqual(onSavings.transfers.map(({ amount }) => amount), ["10.00"]);
    assert.deepEqual((await json(await request("transactions?month=2026-05", { cookie: a }), 200)).transfers, []);
    const card = await json(await request("cards", {
      cookie: a, body: { name: "Visa", limit: "1000", closingDay: 1, dueDay: 8 },
    }), 201);
    assert.deepEqual((await json(await request(`transactions?month=2026-06&card=${card.id}`, { cookie: a }), 200)).transfers, []);

    // Conta com transferência não pode ser excluída; depois de apagar a transferência, pode.
    const blocked = await request(`accounts/${savings.id}`, { method: "DELETE", cookie: a });
    assert.equal(blocked.status, 409);
    assert.match((await blocked.json()).error, /transferências/);
    const [latest] = await json(await request(`transfers?account=${savings.id}`, { cookie: a }), 200);
    await json(await request(`transfers/${latest.id}`, { method: "DELETE", cookie: a }), 204);
    await json(await request(`accounts/${savings.id}`, { method: "DELETE", cookie: a }), 204);
    assert.deepEqual(await balances(), { Banco: "1100.00", Carteira: "-100.00" });
    assert.equal(await total(), totalBefore);
  } finally {
    await t.cleanup();
  }
});
