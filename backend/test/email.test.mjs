import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { Buffer } from "node:buffer";
import { createServer } from "node:net";
import { clearTimeout, setTimeout } from "node:timers";
import { test } from "node:test";
import { cpfFrom, password, setup } from "./helpers.mjs";

/**
 * Servidor SMTP falso, sem TLS nem autenticação: guarda cada mensagem recebida. A API do teste deve
 * apontar SMTP_HOST e SMTP_PORT para ele, com SMTP_SECURE=false (veja o README).
 */
async function fakeSmtp(port) {
  const inbox = [];
  const waiting = new Set();
  const deliver = (message) => {
    inbox.push(message);
    for (const waiter of waiting) waiter();
  };
  const server = createServer((socket) => {
    let buffer = "";
    let data = null;
    let to = [];
    socket.setEncoding("utf8");
    socket.write("220 smtp-falso\r\n");
    socket.on("data", (chunk) => {
      buffer += chunk;
      for (;;) {
        if (data !== null) {
          const end = buffer.indexOf("\r\n.\r\n");
          if (end < 0) return;
          deliver({ to, raw: decode(buffer.slice(0, end)) });
          buffer = buffer.slice(end + 5);
          [data, to] = [null, []];
          socket.write("250 OK\r\n");
          continue;
        }
        const newline = buffer.indexOf("\r\n");
        if (newline < 0) return;
        const line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + 2);
        const command = line.slice(0, 4).toUpperCase();
        if (command === "RCPT") to.push(line.match(/<(.*)>/)[1].toLowerCase());
        if (command === "DATA") {
          data = "";
          socket.write("354 Pode enviar\r\n");
        } else if (command === "QUIT") {
          socket.end("221 Tchau\r\n");
          return;
        } else {
          socket.write(command === "EHLO" || command === "HELO" ? "250 smtp-falso\r\n" : "250 OK\r\n");
        }
      }
    });
  });
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));

  return {
    /** Espera a próxima mensagem para o endereço, depois das que já foram lidas. */
    async next(address, seen = 0) {
      const deadline = Date.now() + 5_000;
      for (;;) {
        const messages = inbox.filter((message) => message.to.includes(address));
        if (messages.length > seen) return messages[seen];
        if (Date.now() > deadline) assert.fail(`Nenhum e-mail para ${address}.`);
        await new Promise((resolve) => {
          const done = () => {
            waiting.delete(done);
            clearTimeout(timer);
            resolve();
          };
          const timer = setTimeout(done, 200);
          waiting.add(done);
        });
      }
    },
    count: (address) => inbox.filter((message) => message.to.includes(address)).length,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

/** Desfaz o quoted-printable e o base64 das partes, para achar o link no texto. */
function decode(raw) {
  const quoted = raw.replace(/=\r\n/g, "").replace(/=([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  const base64 = [...raw.matchAll(/\r\n\r\n([A-Za-z0-9+/=\r\n]{40,})/g)]
    .map(([, block]) => Buffer.from(block.replace(/\r\n/g, ""), "base64").toString("utf8"));
  return [quoted, ...base64].join("\n");
}

const tokenIn = (message, path) => message.raw.match(new RegExp(`${path}\\?token=([\\w-]{43})`))?.[1];
const sha256 = (token) => createHash("sha256").update(token).digest("hex");

test("e-mail: verificação, recuperação de senha, uso único, expiração e limites", async (context) => {
  const port = Number(process.env.TEST_SMTP_PORT ?? 0);
  if (!port) {
    context.skip("Defina TEST_SMTP_PORT e aponte o SMTP da API do teste para essa porta.");
    return;
  }
  const t = setup();
  const { db, request, json } = t;
  const smtp = await fakeSmtp(port);
  // IPs separados por etapa, para os limites de uma etapa não afetarem a outra.
  // O IP tem no máximo 64 caracteres: nomes curtos.
  const ip = (name) => t.email(`i${name}`);
  const profile = async (cookie) => json(await request("auth/me", { cookie }), 200);

  try {
    // Cadastro: a conta nasce sem e-mail confirmado e recebe o link.
    const { email, cookie } = await t.register("verifica");
    assert.equal((await profile(cookie)).emailVerified, false);
    const welcome = await smtp.next(email);
    assert.match(welcome.raw, /Subject: Confirme seu e-mail no Meu Bolso/);
    assert.match(welcome.raw, /Content-Type: text\/html/);
    const first = tokenIn(welcome, "/verificar-email");
    assert.ok(first, "o e-mail deve ter o link de verificação");
    assert.match(welcome.raw, /http:\/\/127\.0\.0\.1:53000\/verificar-email\?token=/);

    // O banco guarda só o hash do token, com validade de 24 horas.
    const { rows: [stored] } = await db.query(`
      SELECT token_hash, round(extract(epoch FROM expires_at - created_at) / 3600)::int AS hours
      FROM auth_tokens WHERE user_id = (SELECT id FROM app_users WHERE email = $1)
    `, [email]);
    assert.deepEqual(stored, { token_hash: sha256(first), hours: 24 });

    // Reenviar gera um link novo e invalida o anterior.
    const verify = (token, from = ip("verifica")) => request("auth/email/verify", { body: { token }, from });
    await json(await request("auth/email/resend", { cookie, body: {} }), 204);
    const second = tokenIn(await smtp.next(email, 1), "/verificar-email");
    assert.notEqual(second, first);
    assert.equal((await verify(first)).status, 400);
    assert.equal((await verify("x".repeat(43))).status, 400);
    assert.equal((await verify("curto")).status, 400);

    // Link vencido.
    await db.query("UPDATE auth_tokens SET expires_at = now() - interval '1 minute' WHERE token_hash = $1", [sha256(second)]);
    const old = await verify(second);
    assert.equal(old.status, 410);
    assert.match((await old.json()).error, /expirou/);

    // Link válido confirma; usar de novo responde que já estava confirmado.
    await json(await request("auth/email/resend", { cookie, body: {} }), 204);
    const third = tokenIn(await smtp.next(email, 2), "/verificar-email");
    assert.deepEqual(await json(await verify(third), 200), { status: "verified" });
    assert.equal((await profile(cookie)).emailVerified, true);
    assert.deepEqual(await json(await verify(third), 200), { status: "already" });
    assert.match((await json(await request("auth/email/resend", { cookie, body: {} }), 400)).error, /já está confirmado/);
    assert.equal((await request("auth/email/resend", { body: {} })).status, 401);

    // Esqueci a senha: a mesma resposta para conta existente, inexistente e só com Google.
    const forgot = (address, from = ip("esqueci")) => request("auth/password/forgot", { body: { email: address }, from });
    const generic = await json(await forgot(email), 200);
    assert.deepEqual(await json(await forgot(t.email("nao-existe")), 200), generic);
    assert.match(generic.message, /Se o e-mail estiver cadastrado/);
    assert.equal((await forgot("invalido")).status, 400);

    const googleEmail = t.email("so-google");
    t.track(googleEmail);
    await db.query(`
      INSERT INTO app_users (email, google_sub, name, cpf, birth_date, phone, city, state, terms_accepted_at, email_verified_at)
      VALUES ($1, $2, 'Pessoa Google', $3, '1990-01-01', '92991234567', 'Manaus', 'AM', now(), now())
    `, [googleEmail, `sub-${googleEmail}`, cpfFrom(String(Math.floor(Math.random() * 1e9)).padStart(9, "0"))]);
    assert.deepEqual(await json(await forgot(googleEmail), 200), generic);
    const notice = await smtp.next(googleEmail);
    assert.match(notice.raw, /login com Google/);
    assert.equal(tokenIn(notice, "/redefinir-senha"), undefined);

    // Link de redefinição: 30 minutos, conferido sem gastar, recusa senha fraca sem gastar.
    const resetMail = await smtp.next(email, 3);
    assert.match(resetMail.raw, /Subject: Redefina sua senha do Meu Bolso/);
    const reset = tokenIn(resetMail, "/redefinir-senha");
    const { rows: [resetRow] } = await db.query(
      "SELECT round(extract(epoch FROM expires_at - created_at) / 60)::int AS minutes FROM auth_tokens WHERE token_hash = $1",
      [sha256(reset)],
    );
    assert.equal(resetRow.minutes, 30);
    const from = ip("redefine");
    const check = (token) => request("auth/password/reset/check", { body: { token }, from });
    const define = (token, pass) => request("auth/password/reset", { body: { token, password: pass }, from });
    assert.deepEqual(await json(await check(reset), 200), { email });
    assert.equal((await check(third)).status, 400, "token de verificação não serve para redefinir");
    assert.match((await json(await define(reset, "1234567890"), 400)).error, /fácil de adivinhar/);

    const newPassword = "uma frase nova e comprida";
    const otherDevice = (await request("auth/login", { body: { email, password } })).headers.get("set-cookie").split(";")[0];
    await json(await define(reset, newPassword), 204);
    // Todas as sessões foram encerradas e só a senha nova funciona.
    assert.equal((await request("dashboard", { cookie })).status, 401);
    assert.equal((await request("dashboard", { cookie: otherDevice })).status, 401);
    assert.equal((await request("auth/login", { body: { email, password } })).status, 401);
    await json(await request("auth/login", { body: { email, password: newPassword } }), 200);
    // Uso único.
    assert.equal((await define(reset, "mais uma frase comprida")).status, 400);
    assert.equal((await check(reset)).status, 400);

    // Um pedido novo invalida o link anterior; link vencido responde 410.
    await json(await forgot(email, ip("esqueci-2")), 200);
    const older = tokenIn(await smtp.next(email, 4), "/redefinir-senha");
    await json(await forgot(email, ip("esqueci-2")), 200);
    const newer = tokenIn(await smtp.next(email, 5), "/redefinir-senha");
    assert.equal((await check(older)).status, 400);
    await db.query("UPDATE auth_tokens SET expires_at = now() - interval '1 minute' WHERE token_hash = $1", [sha256(newer)]);
    assert.equal((await define(newer, "mais uma frase comprida")).status, 410);

    // Redefinir a senha também confirma o e-mail de quem ainda não tinha confirmado.
    const { email: other, cookie: otherCookie } = await t.register("redefine-confirma");
    await json(await forgot(other, ip("esqueci-3")), 200);
    await smtp.next(other);
    const otherReset = tokenIn(await smtp.next(other, 1), "/redefinir-senha");
    await json(await define(otherReset, newPassword), 204);
    assert.equal((await request("dashboard", { cookie: otherCookie })).status, 401);
    const { rows: [confirmed] } = await db.query("SELECT email_verified_at IS NOT NULL AS ok FROM app_users WHERE email = $1", [other]);
    assert.equal(confirmed.ok, true);
  } finally {
    await smtp.close();
    await t.cleanup();
  }
});

test("e-mail: limites de envio por e-mail e por IP, e de uso de links por IP", async (context) => {
  if (!process.env.TEST_SMTP_PORT) {
    context.skip("Defina TEST_SMTP_PORT.");
    return;
  }
  const t = setup();
  const { request, json } = t;
  const ip = (name) => t.email(`i${name}`);
  const forgot = (address, from) => request("auth/password/forgot", { body: { email: address }, from });

  try {
    // 5 pedidos por hora para o mesmo e-mail, exista ou não a conta, mesmo trocando de IP.
    const { email } = await t.register("limite");
    for (const [n, address] of [email, t.email("limite-nao-existe")].entries()) {
      for (let i = 0; i < 5; i++) await json(await forgot(address, ip(`${n}-${i}`)), 200);
      const blocked = await forgot(address, ip(`${n}-x`));
      assert.equal(blocked.status, 429);
      assert.match((await blocked.json()).error, /Muitas tentativas/);
      assert.ok(Number(blocked.headers.get("retry-after")) > 3000);
    }

    // 20 pedidos por hora a partir do mesmo IP, em e-mails quaisquer.
    const crowd = ip("varredura");
    for (let i = 0; i < 20; i++) await json(await forgot(t.email(`varre-${i}`), crowd), 200);
    assert.equal((await forgot(t.email("varre-x"), crowd)).status, 429);

    // 10 usos de link a cada 15 minutos por IP, válidos ou não.
    const guesser = ip("chutes");
    const guess = () => request("auth/password/reset/check", { body: { token: "a".repeat(43) }, from: guesser });
    for (let i = 0; i < 10; i++) assert.equal((await guess()).status, 400);
    assert.equal((await guess()).status, 429);
    assert.equal((await request("auth/email/verify", { body: { token: "a".repeat(43) }, from: guesser })).status, 429);
  } finally {
    await t.cleanup();
  }
});
