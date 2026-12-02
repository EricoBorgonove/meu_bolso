import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { password, setup } from "./helpers.mjs";

test("investimentos: contas, ativos com cotação e por valor, aportes ligados a contas e isolamento", async () => {
  const t = setup();
  const { request, json } = t;

  try {
    assert.equal((await request("investments")).status, 401);
    assert.equal((await request("investments", { body: { name: "X" } })).status, 401);
    assert.equal((await request(`investment-assets/${randomUUID()}/movements`, { body: {} })).status, 401);

    const { cookie: a } = await t.register("inv-a");
    const { cookie: b } = await t.register("inv-b");
    const call = (cookie) => async (path, { status = 200, ...options } = {}) => json(await request(path, { cookie, ...options }), status);
    const asA = call(a);
    const asB = call(b);

    assert.deepEqual(await asA("investments"), {
      totals: { value: "0.00", contributed: "0.00", withdrawn: "0.00", income: "0.00", invested: "0.00", result: "0.00" },
      accounts: [], allocation: [],
    });
    for (const body of [{ name: " " }, { name: "x".repeat(61) }, { name: "XP", institution: "y".repeat(61) }]) {
      await asA("investments", { body, status: 400 });
    }
    const created = await asA("investments", { body: { name: "XP", institution: "XP Investimentos" }, status: 201 });
    const xp = created.account.id;
    await asA("investments", { body: { name: "xp" }, status: 409 });
    const bank = await asA("accounts", { body: { name: "Banco", type: "checking", initialBalance: "10000" }, status: 201 });
    const bankBalance = async () => (await asA("accounts")).find(({ id }) => id === bank.id).balance;

    // Ação: compra com taxas, cotação acompanha a negociação, preço médio pela média móvel.
    for (const body of [{ name: "PETR4", kind: "acao" }, { name: "", kind: "stock" }, { name: "X", kind: "stock", price: "-1" }]) {
      await asA(`investments/${xp}/assets`, { body, status: 400 });
    }
    let detail = await asA(`investments/${xp}/assets`, { body: { name: "PETR4", kind: "stock" }, status: 201 });
    const petr = detail.assets[0].id;
    await asA(`investments/${xp}/assets`, { body: { name: "petr4", kind: "stock" }, status: 409 });
    const move = (asset, body, status = 201) => asA(`investment-assets/${asset}/movements`, { body, status });

    for (const body of [
      { type: "compra", date: "2026-01-10", quantity: "100", unitPrice: "30" },
      { type: "buy", date: "2026-01-10", quantity: "0", unitPrice: "30" },
      { type: "buy", date: "2026-01-10", quantity: "100" },
      { type: "buy", date: "2026-13-10", quantity: "100", unitPrice: "30" },
      { type: "buy", date: "2026-01-10", quantity: "100", unitPrice: "30", fees: "1.234" },
      { type: "gain", date: "2026-01-10", amount: "10" },
      { type: "buy", date: "2026-01-10", quantity: "1", unitPrice: "30", cashAccountId: randomUUID() },
    ]) {
      await move(petr, body, 400);
    }
    detail = await move(petr, { type: "buy", date: "2026-01-10", quantity: "100", unitPrice: "30", fees: "5", cashAccountId: bank.id });
    assert.equal(await bankBalance(), "6995.00");
    detail = await move(petr, { type: "buy", date: "2026-02-10", quantity: "50", unitPrice: "36" });
    let [asset] = detail.assets;
    assert.deepEqual(
      [asset.quantity, asset.price, asset.priceDate, asset.averagePrice, asset.value, asset.contributed, asset.result],
      ["150", "36", "2026-02-10", "32.03", "5400.00", "4805.00", "595.00"],
    );
    // Uma compra mais antiga não muda a cotação.
    await move(petr, { type: "buy", date: "2025-12-01", quantity: "1", unitPrice: "20" });
    assert.equal((await asA(`investments/${xp}`)).assets[0].price, "36");

    detail = await asA(`investment-assets/${petr}`, { method: "PATCH", body: { price: "40" } });
    [asset] = detail.assets;
    assert.deepEqual([asset.quantity, asset.value], ["151", "6040.00"]);

    await move(petr, { type: "sell", date: "2026-03-01", quantity: "152", unitPrice: "40" }, 400);
    await move(petr, { type: "sell", date: "2026-03-01", quantity: "1", unitPrice: "1", fees: "5" }, 400);
    detail = await move(petr, { type: "sell", date: "2026-03-01", quantity: "61", unitPrice: "40", fees: "2", cashAccountId: bank.id });
    [asset] = detail.assets;
    // Venda: 61 × 40 − 2 = 2438. Resultado = 90 × 40 + 2438 − (3005 + 1800 + 20).
    assert.deepEqual([asset.quantity, asset.value, asset.withdrawn, asset.result], ["90", "3600.00", "2438.00", "1213.00"]);
    assert.equal(await bankBalance(), "9433.00");

    detail = await move(petr, { type: "income", date: "2026-03-15", amount: "120", cashAccountId: bank.id, note: "Dividendos" });
    assert.deepEqual([detail.assets[0].income, detail.assets[0].result], ["120.00", "1333.00"]);
    assert.equal(await bankBalance(), "9553.00");
    assert.equal(detail.movements[0].note, "Dividendos");
    assert.equal(detail.movements[0].cashAccountName, "Banco");

    // Renda fixa: acompanhada pelo valor; atualizar o valor lança rendimento ou perda.
    detail = await asA(`investments/${xp}/assets`, { body: { name: "CDB Banco X 2028", kind: "fixed_income" }, status: 201 });
    const cdb = detail.assets.find(({ name }) => name === "CDB Banco X 2028").id;
    await move(cdb, { type: "buy", date: "2026-01-05", quantity: "1", unitPrice: "1000" }, 400);
    detail = await move(cdb, { type: "buy", date: "2026-01-05", amount: "1000", cashAccountId: bank.id });
    await asA(`investment-assets/${cdb}/value`, { body: { value: "1000", date: "2026-02-01" }, status: 400 });
    await asA(`investment-assets/${petr}/value`, { body: { value: "1", date: "2026-02-01" }, status: 400 });
    await asA(`investment-assets/${cdb}/value`, { body: { value: "1050", date: "2026-02-01" } });
    detail = await asA(`investment-assets/${cdb}/value`, { body: { value: "1020", date: "2026-03-01" } });
    let fixed = detail.assets.find(({ id }) => id === cdb);
    assert.deepEqual([fixed.quantity, fixed.value, fixed.result], [null, "1020.00", "20.00"]);
    assert.deepEqual(
      detail.movements.filter(({ assetId }) => assetId === cdb).slice(0, 2).map(({ type, amount }) => [type, amount]),
      [["loss", "30.00"], ["gain", "50.00"]],
    );
    await move(cdb, { type: "sell", date: "2026-03-10", amount: "1020.01" }, 400);
    detail = await move(cdb, { type: "sell", date: "2026-03-10", amount: "520", cashAccountId: bank.id });
    fixed = detail.assets.find(({ id }) => id === cdb);
    assert.deepEqual([fixed.value, fixed.result], ["500.00", "20.00"]);
    await move(cdb, { type: "gain", date: "2026-03-11", amount: "5", cashAccountId: bank.id }, 400);
    assert.equal(await bankBalance(), "9073.00");

    // Totais da conta, resumo geral e distribuição por tipo.
    assert.deepEqual(detail.totals, {
      value: "4100.00", contributed: "5825.00", withdrawn: "2958.00", income: "120.00", invested: "2867.00", result: "1353.00",
    });
    const summary = await asA("investments");
    assert.deepEqual(summary.totals, detail.totals);
    assert.deepEqual(summary.accounts.map(({ name, assetCount, totals }) => [name, assetCount, totals.value]), [["XP", 2, "4100.00"]]);
    assert.deepEqual(summary.allocation, [{ kind: "stock", value: "3600.00" }, { kind: "fixed_income", value: "500.00" }]);

    // O saldo do painel também considera o dinheiro que foi e voltou dos investimentos.
    const dashboard = await asA("dashboard");
    const wallet = (await asA("accounts")).find(({ name }) => name === "Carteira");
    assert.equal(dashboard.balance, (Number(wallet.balance) + 9073).toFixed(2));

    // Excluir movimentação que deixaria o ativo negativo é recusado.
    const firstBuy = detail.movements.find(({ type, assetId, date }) => type === "buy" && assetId === petr && date === "2026-01-10");
    await asA(`investment-movements/${firstBuy.id}`, { method: "DELETE", status: 400 });
    const sale = detail.movements.find(({ type, assetId }) => type === "sell" && assetId === petr);
    detail = await asA(`investment-movements/${sale.id}`, { method: "DELETE" });
    assert.equal(detail.assets.find(({ id }) => id === petr).quantity, "151");
    assert.equal(await bankBalance(), "6635.00");

    // Mudar entre ativo com cotação e por valor só sem movimentações.
    await asA(`investment-assets/${petr}`, { method: "PATCH", body: { kind: "fixed_income" }, status: 400 });
    await asA(`investment-assets/${petr}`, { method: "PATCH", body: { kind: "fii" } });

    // Isolamento entre usuários.
    await asB(`investments/${xp}`, { status: 404 });
    await asB(`investments/${xp}`, { method: "PATCH", body: { name: "Y" }, status: 404 });
    await asB(`investments/${xp}/assets`, { body: { name: "X", kind: "stock" }, status: 404 });
    await asB(`investment-assets/${petr}`, { method: "PATCH", body: { price: "1" }, status: 404 });
    await asB(`investment-assets/${petr}/movements`, { body: { type: "income", date: "2026-01-01", amount: "1" }, status: 404 });
    await asB(`investment-movements/${firstBuy.id}`, { method: "DELETE", status: 404 });
    await asB(`investment-assets/${petr}`, { method: "DELETE", status: 404 });
    assert.deepEqual((await asB("investments")).accounts, []);
    const bx = (await asB("investments", { body: { name: "Minha" }, status: 201 })).account.id;
    const bAsset = (await asB(`investments/${bx}/assets`, { body: { name: "VALE3", kind: "stock" }, status: 201 })).assets[0].id;
    await asB(`investment-assets/${bAsset}/movements`, {
      body: { type: "buy", date: "2026-01-01", quantity: "1", unitPrice: "10", cashAccountId: bank.id }, status: 400,
    });

    // Conta com ativos e conta comum com movimentações não podem ser excluídas.
    await asA(`investments/${xp}`, { method: "DELETE", status: 409 });
    await asA(`accounts/${bank.id}`, { method: "DELETE", status: 409 });
    // Excluir o ativo apaga as movimentações e desfaz o efeito no saldo.
    await asA(`investment-assets/${cdb}`, { method: "DELETE", status: 204 });
    assert.equal(await bankBalance(), "7115.00");
    await asA(`investment-assets/${petr}`, { method: "DELETE", status: 204 });
    assert.equal(await bankBalance(), "10000.00");
    await asA(`investments/${xp}`, { method: "PATCH", body: { name: "XP Inv", institution: null } });
    assert.deepEqual((await asA(`investments/${xp}`)).account.institution, null);
    await asA(`investments/${xp}`, { method: "DELETE", status: 204 });

    // A exclusão do usuário apaga também os investimentos.
    const keep = await asB(`investments/${bx}/assets`, { body: { name: "CDB", kind: "fixed_income" }, status: 201 });
    const [{ id: bWallet }] = await asB("accounts");
    await asB(`investment-assets/${keep.assets.find(({ name }) => name === "CDB").id}/movements`, {
      body: { type: "buy", date: "2026-01-01", amount: "50", cashAccountId: bWallet }, status: 201,
    });
    await asB("auth/me", { method: "DELETE", body: { password }, status: 204 });
  } finally {
    await t.cleanup();
  }
});
