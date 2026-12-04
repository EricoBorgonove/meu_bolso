import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { Buffer } from "node:buffer";
import { test } from "node:test";
import { password, person, setup } from "./helpers.mjs";

/** Código TOTP do passo informado, para o teste fazer o papel do aplicativo autenticador. */
function totp(secret, step) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [...secret].map((char) => alphabet.indexOf(char).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g).map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac("sha1", key).update(counter).digest();
  const offset = digest[digest.length - 1] & 0xf;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
const step = () => Math.floor(Date.now() / 30_000);

test("painel de administração: login em duas etapas, acesso separado, contas, bloqueio e registro", async (context) => {
  const adminEmail = process.env.TEST_ADMIN_EMAIL;
  const adminPassword = process.env.TEST_ADMIN_PASSWORD;
  const secret = process.env.TEST_ADMIN_TOTP_SECRET;
  if (!adminEmail || !adminPassword || !secret) {
    context.skip("Defina TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD e TEST_ADMIN_TOTP_SECRET (e o ADMIN_* da API).");
    return;
  }
  const t = setup();
  const { db, request, json } = t;
  const ip = (name) => t.email(`a${name}`);
  const cookieOf = (response) => response.headers.get("set-cookie")?.split(";")[0];
  const login = (body, from) => request("auth/login", { body, from });
  const totpStep = (body, from) => request("admin/login/totp", { body, from });

  /** Login completo do administrador; zera o último código usado para poder entrar de novo. */
  async function adminLogin(from = ip("ok")) {
    await db.query("UPDATE admin_state SET last_totp_step = 0");
    const { ticket } = await json(await login({ email: adminEmail, password: adminPassword }, from), 200);
    const response = await totpStep({ ticket, code: totp(secret, step()) }, from);
    await json(response, 200);
    return cookieOf(response);
  }

  try {
    // O e-mail do administrador não pode virar conta de usuário.
    const { email, userId, cookie: userCookie } = await t.register("admin-alvo");
    const reserved = await request("auth/register", {
      body: { ...person(), email: adminEmail, password },
      from: ip("cadastro"),
    });
    assert.equal(reserved.status, 409);

    // Etapa 1: senha. Certa, devolve só a ficha para o código, sem cookie de sessão.
    assert.equal((await login({ email: adminEmail, password: "senha errada mas longa" }, ip("e1"))).status, 401);
    const first = await login({ email: adminEmail.toUpperCase(), password: adminPassword }, ip("e1"));
    const { admin, ticket } = await json(first, 200);
    assert.equal(admin, true);
    assert.equal(first.headers.get("set-cookie"), null);

    // Etapa 2: código. Errado ou com ficha falsa, recusa; certo, abre a sessão; repetido, recusa.
    await db.query("UPDATE admin_state SET last_totp_step = 0");
    assert.equal((await totpStep({ ticket, code: "000000" }, ip("e2"))).status, 401);
    assert.equal((await totpStep({ ticket: "falsa", code: totp(secret, step()) }, ip("e2"))).status, 401);
    const code = totp(secret, step());
    const opened = await totpStep({ ticket, code }, ip("e2"));
    await json(opened, 200);
    const adminCookie = cookieOf(opened);
    assert.match(adminCookie, /^mb_admin=/);
    assert.match(opened.headers.get("set-cookie"), /SameSite=Strict/i);
    assert.equal((await totpStep({ ticket, code }, ip("e2"))).status, 401, "o mesmo código não vale duas vezes");

    // Acessos separados: o administrador não abre telas de usuário, e o usuário não abre o painel.
    await json(await request("admin/session", { cookie: adminCookie }), 200);
    assert.equal((await request("dashboard", { cookie: adminCookie })).status, 401);
    assert.equal((await request("auth/me", { cookie: adminCookie })).status, 401);
    assert.equal((await request("admin/overview", { cookie: userCookie })).status, 401);
    assert.equal((await request("admin/overview")).status, 401);

    // Visão geral e lista: dados cadastrais e quantidades, sem valores financeiros.
    await json(await request("accounts", { cookie: userCookie, body: { name: "Banco", type: "checking", initialBalance: "1234.56" } }), 201);
    const overview = await json(await request("admin/overview", { cookie: adminCookie }), 200);
    assert.ok(overview.total >= 1 && overview.active30 >= 1);
    assert.equal(overview.signups.length, 12);
    const list = await json(await request(`admin/users?q=${encodeURIComponent(email)}`, { cookie: adminCookie }), 200);
    assert.equal(list.total, 1);
    const [row] = list.users;
    assert.equal(row.id, userId);
    assert.match(row.cpf, /^\d{3}\.\*\*\*\.\*\*\*-\d{2}$/);
    assert.equal(row.counts.accounts, 2, "a Carteira padrão e a conta criada");
    assert.ok(row.lastSeenAt);
    assert.doesNotMatch(JSON.stringify(list), /1234[.,]56|balance|amount|password_hash|\$2[aby]\$/);
    assert.equal((await json(await request("admin/users?q=%25", { cookie: adminCookie }), 200)).total, 0, "% é literal");

    const detail = await json(await request(`admin/users/${userId}`, { cookie: adminCookie }), 200);
    assert.equal(detail.sessionList.length, 1);
    assert.equal((await request("admin/users/nao-existe", { cookie: adminCookie })).status, 404);

    // Bloqueio: exige motivo, derruba a sessão e impede o login; desbloquear libera.
    const block = (body) => request(`admin/users/${userId}/block`, { cookie: adminCookie, body });
    assert.equal((await block({})).status, 400);
    await json(await block({ reason: "Teste de bloqueio" }), 204);
    assert.equal((await request("dashboard", { cookie: userCookie })).status, 401);
    const refused = await login({ email, password }, ip("u"));
    assert.equal(refused.status, 403);
    assert.match((await refused.json()).error, /bloqueada/);
    assert.equal((await block({ reason: "de novo" })).status, 400);
    await json(await request(`admin/users/${userId}/unblock`, { cookie: adminCookie, body: {} }), 204);
    const back = await login({ email, password }, ip("u"));
    await json(back, 200);

    // Encerrar sessões e reenviar a confirmação de e-mail.
    await json(await request(`admin/users/${userId}/sessions`, { cookie: adminCookie, method: "DELETE" }), 204);
    assert.equal((await request("dashboard", { cookie: cookieOf(back) })).status, 401);
    await json(await request(`admin/users/${userId}/resend-verification`, { cookie: adminCookie, body: {} }), 204);

    // Registro de ações, que a API não consegue alterar nem apagar.
    const { entries } = await json(await request("admin/audit", { cookie: adminCookie }), 200);
    const ids = entries.map((entry) => Number(entry.id));
    assert.deepEqual(ids, [...ids].sort((a, b) => b - a), "do mais novo para o mais antigo");
    const actions = entries.filter((entry) => entry.targetUserId === userId).map((entry) => entry.action);
    for (const action of ["ver_conta", "bloquear", "desbloquear", "encerrar_sessoes", "reenviar_verificacao"]) {
      assert.ok(actions.includes(action), action);
    }
    assert.ok(entries.some((entry) => entry.action === "login_codigo_errado"));
    const { rows: [grants] } = await db.query(
      "SELECT has_table_privilege('meu_bolso_app', 'admin_audit', 'UPDATE') AS upd, has_table_privilege('meu_bolso_app', 'admin_audit', 'DELETE') AS del",
    );
    assert.deepEqual(grants, { upd: false, del: false });

    // Sessão parada há mais de 30 minutos vence; sair encerra a sessão de verdade.
    const idle = await adminLogin();
    await db.query("UPDATE admin_sessions SET last_seen_at = now() - interval '31 minutes'");
    assert.equal((await request("admin/session", { cookie: idle })).status, 401);
    const active = await adminLogin();
    await json(await request("admin/logout", { cookie: active, body: {} }), 204);
    assert.equal((await request("admin/session", { cookie: active })).status, 401);

    // Limite: 5 erros do mesmo IP bloqueiam o login do administrador, mesmo com a senha certa.
    const attacker = ip("ataque");
    for (let i = 0; i < 5; i++) {
      assert.equal((await login({ email: adminEmail, password: "senha errada mas longa" }, attacker)).status, 401);
    }
    const blocked = await login({ email: adminEmail, password: adminPassword }, attacker);
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers.get("retry-after")) > 0);
  } finally {
    await db.query("DELETE FROM admin_sessions");
    await db.query("DELETE FROM auth_attempts WHERE kind = 'admin'");
    await t.cleanup();
  }
});
