import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import { setup } from "./helpers.mjs";

test("entrada pelo painel do site: bilhete conferido nele, sessão separada, registro e volta ao sair", async (context) => {
  const port = Number(process.env.TEST_ADMIN_SITE_PORT);
  if (!port) {
    context.skip("Defina TEST_ADMIN_SITE_PORT (e ADMIN_SITE_URL na API).");
    return;
  }
  const valid = new Set();
  const asked = [];
  let down = false;
  const site = createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    const { system, ticket } = JSON.parse(body);
    asked.push([request.method, request.url, system]);
    const ok = valid.delete(ticket);
    response.writeHead(down ? 500 : ok ? 200 : 401, { "content-type": "application/json" });
    response.end(JSON.stringify({ ok }));
  });
  await new Promise((resolve) => site.listen(port, "127.0.0.1", resolve));

  const t = setup();
  const { request, json } = t;
  const from = t.email("site");
  const ticketOf = (letter) => letter.repeat(43);
  const enter = (ticket) => request("admin/login/site", { body: { ticket }, from });

  try {
    // Bilhete malformado nem chega ao site; o recusado e o site fora do ar não abrem sessão.
    for (const ticket of ["", "curto", `${ticketOf("a")}!`]) assert.equal((await enter(ticket)).status, 401);
    assert.equal(asked.length, 0);
    const refused = await enter(ticketOf("x"));
    assert.equal(refused.status, 401);
    assert.equal(refused.headers.get("set-cookie"), null);
    down = true;
    assert.equal((await enter(ticketOf("x"))).status, 424);
    down = false;

    valid.add(ticketOf("a"));
    const opened = await enter(ticketOf("a"));
    await json(opened, 200);
    assert.deepEqual(asked.at(-1), ["POST", "/api/admin/ticket", "meubolso"]);
    assert.match(opened.headers.get("set-cookie"), /^mb_admin=.*SameSite=Strict/i);
    const cookie = opened.headers.get("set-cookie").split(";")[0];
    assert.equal((await enter(ticketOf("a"))).status, 401, "o bilhete vale uma vez");

    // A sessão abre o painel, não as telas de usuário, e a entrada fica no registro.
    await json(await request("admin/overview", { cookie }), 200);
    assert.equal((await request("dashboard", { cookie })).status, 401);
    const { entries } = await json(await request("admin/audit", { cookie }), 200);
    assert.ok(entries.some((entry) => entry.action === "login_site" && entry.ip === from));

    const { returnTo } = await json(await request("admin/logout", { cookie, body: {} }), 200);
    assert.equal(returnTo, `http://127.0.0.1:${port}/admin`);
    assert.equal((await request("admin/session", { cookie })).status, 401);
  } finally {
    site.close();
    await t.cleanup();
  }
});
