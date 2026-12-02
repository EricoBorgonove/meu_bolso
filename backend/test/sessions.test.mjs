import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { password, setup } from "./helpers.mjs";

test("sessões: lista de aparelhos, encerrar uma, encerrar as outras e sair de verdade", async () => {
  const t = setup();
  const { db, request, json } = t;
  const cookieOf = (response) => response.headers.get("set-cookie").split(";")[0];

  try {
    assert.equal((await request("auth/sessions")).status, 401);
    assert.equal((await request("auth/sessions?scope=others", { method: "DELETE" })).status, 401);

    const { email, cookie: first } = await t.register("sessoes");
    const { cookie: other } = await t.register("sessoes-b");
    const login = async (agent, from) => {
      const response = await request("auth/login", { body: { email, password }, agent, from });
      assert.equal(response.status, 200);
      return cookieOf(response);
    };
    const phone = await login("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1", "203.0.113.7");
    const laptop = await login("Mozilla/5.0 (Macintosh) Chrome/140.0", "198.51.100.2");
    const ok = async (cookie, status = 200) => assert.equal((await request("dashboard", { cookie })).status, status);

    const sessions = await json(await request("auth/sessions", { cookie: phone }), 200);
    assert.equal(sessions.length, 3);
    assert.deepEqual(sessions.map(({ current }) => current), [true, false, false]);
    assert.match(sessions[0].userAgent, /iPhone/);
    assert.equal(sessions[0].ip, "203.0.113.7");
    assert.deepEqual(Object.keys(sessions[0]).sort(), ["createdAt", "current", "id", "idleMinutes", "ip", "lastSeenAt", "userAgent"]);
    const laptopId = sessions.find(({ userAgent }) => /Macintosh/.test(userAgent ?? "")).id;

    // Outro usuário não vê nem encerra estas sessões.
    const othersList = await json(await request("auth/sessions", { cookie: other }), 200);
    assert.equal(othersList.length, 1);
    await json(await request(`auth/sessions/${laptopId}`, { method: "DELETE", cookie: other }), 404);
    await json(await request("auth/sessions/abc", { method: "DELETE", cookie: phone }), 404);

    // Encerrar uma sessão derruba aquele aparelho na hora.
    await json(await request(`auth/sessions/${laptopId}`, { method: "DELETE", cookie: phone }), 204);
    await ok(laptop, 401);
    await ok(phone);

    // Depois de sair, o mesmo cookie não vale mais, mesmo se alguém o tiver copiado.
    await json(await request("auth/logout", { cookie: first, body: {} }), 204);
    await ok(first, 401);
    assert.equal((await json(await request("auth/sessions", { cookie: phone }), 200)).length, 1);

    // Sair dos outros aparelhos mantém só a sessão atual.
    const tablet = await login("Tablet", undefined);
    await json(await request("auth/sessions", { method: "DELETE", cookie: phone }), 400);
    await json(await request("auth/sessions?scope=others", { method: "DELETE", cookie: phone }), 204);
    await ok(tablet, 401);
    await ok(phone);
    await ok(other);

    // O último acesso é atualizado no máximo a cada 5 minutos.
    const [{ id: phoneId }] = await json(await request("auth/sessions", { cookie: phone }), 200);
    await db.query("UPDATE sessions SET last_seen_at = now() - interval '1 hour' WHERE id = $1", [phoneId]);
    assert.equal((await json(await request("auth/sessions", { cookie: phone }), 200))[0].idleMinutes, 0);
    const { rows: [seen] } = await db.query(
      "SELECT now() - last_seen_at < interval '1 minute' AS fresh FROM sessions WHERE id = $1", [phoneId],
    );
    assert.equal(seen.fresh, true);

    // Sessão vencida no banco não vale, ainda que o cookie não tenha vencido.
    await db.query("UPDATE sessions SET expires_at = now() - interval '1 second' WHERE id = $1", [phoneId]);
    await ok(phone, 401);

    // Cookie com assinatura inválida ou id inexistente.
    const [header, payload] = phone.split("=")[1].split(".");
    await ok(`mb_session=${header}.${payload}.assinatura-falsa`, 401);
    await ok(`mb_session=${randomUUID()}`, 401);
  } finally {
    await t.cleanup();
  }
});
