import assert from "node:assert/strict";
import { test } from "node:test";
import { cpfFrom, password, person, setup } from "./helpers.mjs";

/** Data de hoje (no fuso da API) menos `years` anos, mais `days` dias, no formato AAAA-MM-DD. */
function yearsAgo(years, days = 0) {
  const timeZone = process.env.APP_TIME_ZONE ?? "America/Manaus";
  const date = new Date(`${new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date())}T12:00:00Z`);
  date.setUTCFullYear(date.getUTCFullYear() - years);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

test("cadastro completo: CPF único, idade mínima, celular, cidade, UF e aceite da política", async () => {
  const t = setup();
  const { request, json } = t;
  const register = (email, fields) => request("auth/register", { body: { ...person(), email, password, ...fields } });

  try {
    assert.equal((await request("auth/me")).status, 401);
    assert.equal((await request("auth/me", { method: "PATCH", body: { name: "X" } })).status, 401);

    const email = t.email("perfil");
    t.track(email);
    for (const [fields, message] of [
      [{ name: undefined }, /nome completo/],
      [{ name: "   " }, /nome completo/],
      [{ name: "x".repeat(81) }, /80/],
      [{ cpf: undefined }, /CPF válido/],
      [{ cpf: "123.456.789-00" }, /CPF válido/],
      [{ cpf: "111.111.111-11" }, /CPF válido/],
      [{ cpf: "1234567890" }, /CPF válido/],
      [{ birthDate: undefined }, /data de nascimento/],
      [{ birthDate: "20/05/1990" }, /AAAA-MM-DD/],
      [{ birthDate: yearsAgo(18, 1) }, /pelo menos 18 anos/],
      [{ birthDate: yearsAgo(-1) }, /data de nascimento válida/],
      [{ phone: "92 3234-5678" }, /celular válido/],
      [{ phone: "(00) 99123-4567" }, /celular válido/],
      [{ phone: undefined }, /celular válido/],
      [{ city: "" }, /cidade/],
      [{ city: "12" }, /cidade/],
      [{ state: "XX" }, /estado/],
      [{ state: undefined }, /estado/],
      [{ acceptTerms: false }, /política de privacidade/],
      [{ acceptTerms: undefined }, /política de privacidade/],
    ]) {
      const response = await register(email, fields);
      assert.equal(response.status, 400, JSON.stringify(fields));
      assert.match((await response.json()).error, message, JSON.stringify(fields));
    }

    // Exatamente 18 anos hoje já pode. CPF, celular e UF aceitam pontuação, +55 e minúsculas.
    const cpf = cpfFrom("529982247");
    const registered = await register(email, {
      name: "  Maria   da  Silva ", cpf: "529.982.247-25", birthDate: yearsAgo(18),
      phone: "+55 (92) 99123-4567", city: " São  Paulo ", state: "sp", acceptTerms: "true",
    });
    assert.equal(registered.status, 201, await registered.clone().text());
    assert.equal(cpf, "52998224725");
    const cookie = registered.headers.get("set-cookie").split(";")[0];

    // Um CPF só pode ter uma conta, com qualquer e-mail.
    const sameCpf = t.email("mesmo-cpf");
    t.track(sameCpf);
    const duplicate = await register(sameCpf, { cpf });
    assert.equal(duplicate.status, 409);
    assert.match((await duplicate.json()).error, /CPF/);
    const duplicateEmail = await register(email, {});
    assert.equal(duplicateEmail.status, 409);
    assert.match((await duplicateEmail.json()).error, /e-mail/);

    const me = await json(await request("auth/me", { cookie }), 200);
    assert.deepEqual({ ...me, userId: undefined, createdAt: undefined, termsAcceptedAt: undefined }, {
      userId: undefined, email, name: "Maria da Silva", cpf, birthDate: yearsAgo(18),
      phone: "92991234567", city: "São Paulo", state: "SP", createdAt: undefined, termsAcceptedAt: undefined,
      hasPassword: true, googleLinked: false, emailVerified: false,
      secondaryEmail: null, secondaryEmailVerified: false, pendingEmail: null,
    });
    assert.ok(!Number.isNaN(Date.parse(me.createdAt)));
    assert.ok(!Number.isNaN(Date.parse(me.termsAcceptedAt)));

    const edited = await json(await request("auth/me", {
      method: "PATCH", cookie, body: { name: "Maria S.", city: "Manaus", state: "AM", phone: "92 98888-7777" },
    }), 200);
    assert.deepEqual([edited.name, edited.city, edited.state, edited.phone], ["Maria S.", "Manaus", "AM", "92988887777"]);
    const onlyCity = await json(await request("auth/me", { method: "PATCH", cookie, body: { city: "Belém" } }), 200);
    assert.deepEqual([onlyCity.name, onlyCity.city, onlyCity.state], ["Maria S.", "Belém", "AM"]);
    for (const body of [{}, { name: "" }, { state: "ZZ" }, { phone: "123" }]) {
      await json(await request("auth/me", { method: "PATCH", cookie, body }), 400);
    }
    // CPF, nascimento e e-mail não mudam por esta rota.
    const ignored = await json(await request("auth/me", {
      method: "PATCH", cookie,
      body: { city: "Belém", cpf: cpfFrom("111444777"), birthDate: "1950-01-01", email: "outro@example.com" },
    }), 200);
    assert.deepEqual([ignored.cpf, ignored.birthDate, ignored.email], [cpf, yearsAgo(18), email]);
  } finally {
    await t.cleanup();
  }
});
