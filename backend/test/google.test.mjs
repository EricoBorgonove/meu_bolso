import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { test } from "node:test";
import { URL, URLSearchParams } from "node:url";
import { SignJWT, exportJWK, generateKeyPair } from "jose";
import { cpfFrom, password, person, setup } from "./helpers.mjs";

/**
 * Google falso: publica a chave pública em /jwks e troca códigos por ID tokens em /token,
 * conferindo client_id, client_secret, redirect_uri e o PKCE. A API do teste deve apontar
 * GOOGLE_TOKEN_URL e GOOGLE_JWKS_URL para ele (veja o README).
 */
async function fakeGoogle(port, clientId) {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const strangerKey = (await generateKeyPair("RS256")).privateKey;
  const jwk = { ...(await exportJWK(publicKey)), kid: "fake", alg: "RS256", use: "sig" };
  const codes = new Map();
  const server = createServer(async (request, response) => {
    const send = (status, body) => {
      response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
    };
    if (request.url === "/jwks") return send(200, { keys: [jwk] });
    if (request.url !== "/token" || request.method !== "POST") return send(404, {});
    let raw = "";
    for await (const chunk of request) raw += chunk;
    const form = new URLSearchParams(raw);
    const grant = codes.get(form.get("code"));
    codes.delete(form.get("code"));
    const challenge = createHash("sha256").update(form.get("code_verifier") ?? "").digest("base64url");
    if (!grant || form.get("client_id") !== clientId || form.get("client_secret") !== process.env.TEST_GOOGLE_CLIENT_SECRET
      || form.get("redirect_uri") !== grant.redirectUri || challenge !== grant.challenge) {
      return send(400, { error: "invalid_grant" });
    }
    const { key = privateKey, ...claims } = grant.claims;
    const idToken = await new SignJWT({ email_verified: true, ...claims })
      .setProtectedHeader({ alg: "RS256", kid: "fake" })
      .setIssuer("https://accounts.google.com")
      .setAudience(claims.aud ?? clientId)
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(key);
    send(200, { id_token: idToken, access_token: "x", token_type: "Bearer" });
  });
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
  return { codes, strangerKey, close: () => new Promise((resolve) => server.close(resolve)) };
}

test("login com Google: cadastro, entrada, ligação a conta com senha, desligar e excluir", async (context) => {
  const t = setup();
  const { request, json } = t;
  if (!(await json(await request("auth/google"), 200)).enabled) {
    await t.cleanup();
    context.skip("A API do teste não tem o login com Google configurado.");
    return;
  }
  const google = await fakeGoogle(Number(process.env.TEST_GOOGLE_PORT ?? 54010), process.env.TEST_GOOGLE_CLIENT_ID);
  const cookieOf = (response) => response.headers.get("set-cookie")?.split(";")[0];

  /** Faz o caminho completo: início, "consentimento" com as claims dadas e retorno à API. */
  async function googleLogin(claims, tweak = {}) {
    const start = await json(await request("auth/google/start", { body: {} }), 200);
    const url = new URL(start.url);
    const code = randomUUID();
    google.codes.set(code, {
      claims: { nonce: url.searchParams.get("nonce"), ...claims },
      challenge: url.searchParams.get("code_challenge"),
      redirectUri: url.searchParams.get("redirect_uri"),
    });
    return request("auth/google/callback", {
      body: { code, codeVerifier: start.codeVerifier, nonce: start.nonce, ...tweak },
    });
  }

  try {
    // O endereço de autorização leva PKCE S256, state, nonce e só os escopos básicos.
    const start = await json(await request("auth/google/start", { body: {} }), 200);
    const url = new URL(start.url);
    assert.equal(url.searchParams.get("scope"), "openid email profile");
    assert.equal(url.searchParams.get("code_challenge_method"), "S256");
    assert.equal(url.searchParams.get("state"), start.state);
    assert.equal(url.searchParams.get("nonce"), start.nonce);
    assert.equal(url.searchParams.get("code_challenge"), createHash("sha256").update(start.codeVerifier).digest("base64url"));
    assert.notEqual((await json(await request("auth/google/start", { body: {} }), 200)).state, start.state);

    // Primeira entrada: pede os dados que faltam; a conta nasce sem senha.
    const email = t.email("google-novo");
    t.track(email);
    const sub = randomUUID();
    const first = await json(await googleLogin({ sub, email: email.toUpperCase(), name: "Ana Google" }), 200);
    assert.deepEqual({ ...first, ticket: undefined }, { status: "register", ticket: undefined, email, name: "Ana Google" });
    assert.equal(cookieOf(await googleLogin({ sub, email })), undefined);

    const registerBody = { ...person({ name: "Ana Google" }), ticket: first.ticket };
    await json(await request("auth/google/register", { body: { ...registerBody, ticket: "falso" } }), 401);
    await json(await request("auth/google/register", { body: { ...registerBody, acceptTerms: false } }), 400);
    await json(await request("auth/google/register", { body: { ...registerBody, cpf: "123" } }), 400);
    const created = await request("auth/google/register", { body: registerBody });
    assert.equal(created.status, 201, await created.clone().text());
    const cookie = cookieOf(created);
    const me = await json(await request("auth/me", { cookie }), 200);
    assert.deepEqual([me.email, me.hasPassword, me.googleLinked], [email, false, true]);
    await json(await request("auth/google/register", { body: registerBody }), 409);

    // Entradas seguintes vão direto; a senha não serve para uma conta sem senha.
    const again = await googleLogin({ sub, email });
    assert.equal(again.status, 200);
    assert.ok(cookieOf(again));
    await json(await request("dashboard", { cookie: cookieOf(again) }), 200);
    await json(await request("auth/login", { body: { email, password } }), 401);

    // Outro Google com o mesmo e-mail de uma conta só-Google é recusado.
    await json(await googleLogin({ sub: randomUUID(), email }), 409);

    // Retornos inválidos.
    await json(await googleLogin({ sub, email }, { nonce: "outro" }), 400);
    await json(await googleLogin({ sub, email }, { codeVerifier: "x".repeat(50) }), 400);
    await json(await googleLogin({ sub, email, email_verified: false }), 400);
    await json(await googleLogin({ sub, email, aud: "outro-app" }), 400);
    await json(await googleLogin({ sub, email, key: google.strangerKey }), 400);
    await json(await request("auth/google/callback", { body: {} }), 400);

    // Conta só-Google: definir senha (sem senha atual), e então pode desligar o Google.
    await json(await request("auth/google", { method: "DELETE", cookie }), 400);
    await json(await request("auth/password", { cookie, body: { newPassword: "minha primeira senha" } }), 204);
    await json(await request("auth/password", { cookie, body: { newPassword: "outra frase longa aqui" } }), 400);
    assert.equal((await json(await request("auth/me", { cookie }), 200)).hasPassword, true);
    await json(await request("auth/google", { method: "DELETE", cookie }), 204);
    assert.equal((await json(await request("auth/me", { cookie }), 200)).googleLinked, false);

    // Conta com senha e mesmo e-mail: o Google pede a senha uma vez para ligar.
    const linkStart = await json(await googleLogin({ sub, email, name: "Ana" }), 200);
    assert.equal(linkStart.status, "link");
    await json(await request("auth/google/register", { body: { ...registerBody, ticket: linkStart.ticket } }), 401);
    await json(await request("auth/google/link", { body: { ticket: linkStart.ticket, password: "errada errada" } }), 400);
    const linked = await request("auth/google/link", { body: { ticket: linkStart.ticket, password: "minha primeira senha" } });
    assert.equal(linked.status, 200);
    assert.ok(cookieOf(linked));
    await json(await request("auth/google/link", { body: { ticket: linkStart.ticket, password: "minha primeira senha" } }), 409);
    assert.equal((await googleLogin({ sub, email })).status, 200);
    assert.equal((await json(await request("auth/me", { cookie }), 200)).googleLinked, true);

    // CPF já usado não serve para uma conta nova pelo Google.
    const otherEmail = t.email("google-cpf");
    t.track(otherEmail);
    const ticket = (await json(await googleLogin({ sub: randomUUID(), email: otherEmail, name: "B" }), 200)).ticket;
    const usedCpf = (await json(await request("auth/me", { cookie }), 200)).cpf;
    const dup = await request("auth/google/register", { body: { ...person(), cpf: usedCpf, ticket } });
    assert.equal(dup.status, 409);
    assert.match((await dup.json()).error, /CPF/);

    // Excluir uma conta sem senha pede a palavra EXCLUIR.
    const solo = await request("auth/google/register", { body: { ...person({ cpf: cpfFrom("987654321") }), ticket } });
    assert.equal(solo.status, 201, await solo.clone().text());
    const soloCookie = cookieOf(solo);
    await json(await request("auth/me", { method: "DELETE", cookie: soloCookie, body: {} }), 400);
    await json(await request("auth/me", { method: "DELETE", cookie: soloCookie, body: { confirm: "excluir" } }), 204);
    await json(await request("dashboard", { cookie: soloCookie }), 401);
  } finally {
    await google.close();
    await t.cleanup();
  }
});
