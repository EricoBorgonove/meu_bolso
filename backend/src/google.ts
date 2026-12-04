import { createHash, randomBytes } from "node:crypto";
import type { Request, Response } from "express";
import { SignJWT, createRemoteJWKSet, jwtVerify } from "jose";
import type { Pool } from "pg";
import type { Auth, Session, User } from "./auth.js";
import { HttpError, conflict, invalid } from "./http.js";
import { parsePerson } from "./people.js";
import { parseBody } from "./validation.js";

/**
 * Configuração do login com Google, lida do ambiente. Sem GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET e
 * GOOGLE_REDIRECT_URI, o login com Google fica desligado. As URLs do Google podem ser trocadas
 * só para os testes, que usam um servidor falso.
 */
export function googleConfig(env = process.env) {
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  const redirectUri = env.GOOGLE_REDIRECT_URI?.trim();
  if (!clientId || !clientSecret || !redirectUri) return null;
  return {
    clientId,
    clientSecret,
    redirectUri,
    authUrl: env.GOOGLE_AUTH_URL ?? "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: env.GOOGLE_TOKEN_URL ?? "https://oauth2.googleapis.com/token",
    jwksUrl: env.GOOGLE_JWKS_URL ?? "https://www.googleapis.com/oauth2/v3/certs",
  };
}

type GoogleConfig = NonNullable<ReturnType<typeof googleConfig>>;

const issuers = ["https://accounts.google.com", "accounts.google.com"];
const ticketAudience = "meu-bolso-google";
const ticketMinutes = 15;

/** Identidade confirmada pelo Google. */
interface GoogleIdentity {
  sub: string;
  email: string;
  name: string;
}

type TicketPurpose = "register" | "link";

const random = (bytes = 32) => randomBytes(bytes).toString("base64url");

export function createGoogleAuth(pool: Pool, auth: Auth, today: () => string, config: GoogleConfig | null) {
  const { key, throttle, blocked, setSession, confirmPassword, clientIp, isReserved } = auth.internals;
  const jwks = config ? createRemoteJWKSet(new URL(config.jwksUrl)) : null;

  function enabled(): GoogleConfig {
    if (!config) throw new HttpError(404, "O login com Google não está configurado.");
    return config;
  }

  /**
   * Ficha curta e assinada que guarda a identidade do Google entre o retorno do Google e o passo
   * seguinte (completar o cadastro ou ligar a uma conta existente).
   */
  async function issueTicket(identity: GoogleIdentity, purpose: TicketPurpose) {
    return new SignJWT({ email: identity.email, name: identity.name, purpose })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(identity.sub)
      .setAudience(ticketAudience)
      .setIssuedAt()
      .setExpirationTime(`${ticketMinutes}m`)
      .sign(key);
  }

  async function readTicket(value: unknown, purpose: TicketPurpose): Promise<GoogleIdentity> {
    try {
      const { payload } = await jwtVerify(String(value ?? ""), key, {
        algorithms: ["HS256"], audience: ticketAudience, requiredClaims: ["exp", "sub"],
      });
      if (payload.purpose === purpose && typeof payload.email === "string" && payload.sub) {
        return { sub: payload.sub, email: payload.email, name: String(payload.name ?? "") };
      }
    } catch {
      // cai na mensagem abaixo
    }
    throw new HttpError(401, "O login com Google expirou. Entre com o Google de novo.");
  }

  /** Troca o código pelo ID token no Google e confere assinatura, emissor, público, nonce e e-mail. */
  async function identify(code: string, codeVerifier: string, nonce: string): Promise<GoogleIdentity> {
    const google = enabled();
    let idToken: unknown;
    try {
      const response = await fetch(google.tokenUrl, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          code_verifier: codeVerifier,
          client_id: google.clientId,
          client_secret: google.clientSecret,
          redirect_uri: google.redirectUri,
        }),
        redirect: "error",
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) invalid("O Google recusou o login. Tente de novo.");
      idToken = ((await response.json()) as { id_token?: unknown }).id_token;
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError(503, "Não foi possível falar com o Google. Tente de novo.");
    }
    try {
      const { payload } = await jwtVerify(String(idToken ?? ""), jwks!, {
        issuer: issuers, audience: google.clientId, requiredClaims: ["exp", "sub", "email"],
      });
      if (payload.nonce !== nonce) throw new Error("nonce");
      if (payload.email_verified !== true) {
        invalid("Este e-mail ainda não foi verificado no Google.");
      }
      const email = String(payload.email).trim().toLowerCase();
      const name = typeof payload.name === "string" ? payload.name.trim().slice(0, 80) : "";
      return { sub: String(payload.sub), email, name };
    } catch (error) {
      if (error instanceof HttpError) throw error;
      invalid("Não foi possível confirmar o login com o Google. Tente de novo.");
    }
  }

  return {
    status() {
      return { enabled: Boolean(config) };
    },

    /** Endereço de autorização do Google com state, nonce e PKCE (S256), gerados aqui. */
    start() {
      const google = enabled();
      const state = random();
      const nonce = random();
      const codeVerifier = random(48);
      const url = new URL(google.authUrl);
      url.search = new URLSearchParams({
        client_id: google.clientId,
        redirect_uri: google.redirectUri,
        response_type: "code",
        scope: "openid email profile",
        state,
        nonce,
        code_challenge: createHash("sha256").update(codeVerifier).digest("base64url"),
        code_challenge_method: "S256",
        prompt: "select_account",
      }).toString();
      return { url: url.toString(), state, nonce, codeVerifier };
    },

    /**
     * Retorno do Google. Conta já ligada: abre a sessão. E-mail de uma conta com senha: pede a senha
     * para ligar. E-mail novo: pede os dados que faltam para completar o cadastro.
     */
    async callback(request: Request, response: Response) {
      const body = parseBody(request.body);
      const [code, codeVerifier, nonce] = [body.code, body.codeVerifier, body.nonce];
      if (typeof code !== "string" || typeof codeVerifier !== "string" || typeof nonce !== "string"
        || !code || codeVerifier.length < 43 || !nonce) {
        invalid("Retorno do Google inválido.");
      }
      const identity = await identify(code, codeVerifier, nonce);
      const { rows: [linked] } = await pool.query<User>(
        "SELECT id, email FROM app_users WHERE google_sub = $1",
        [identity.sub],
      );
      if (linked) {
        await setSession(request, response, linked, 200);
        return;
      }
      const { rows: [existing] } = await pool.query<{ has_password: boolean }>(
        "SELECT password_hash IS NOT NULL AS has_password FROM app_users WHERE email = $1",
        [identity.email],
      );
      if (isReserved(identity.email)) conflict("Este e-mail não pode ser usado no Meu Bolso.");
      if (existing && !existing.has_password) {
        conflict("Este e-mail já está ligado a outra conta Google.");
      }
      const purpose: TicketPurpose = existing ? "link" : "register";
      response.status(200).json({
        status: purpose,
        ticket: await issueTicket(identity, purpose),
        email: identity.email,
        name: identity.name,
      });
    },

    /**
     * Completa o cadastro de quem entrou pelo Google pela primeira vez. A conta nasce sem senha e
     * com o e-mail confirmado, porque o Google já o verificou.
     */
    async register(request: Request, response: Response) {
      const body = parseBody(request.body);
      const identity = await readTicket(body.ticket, "register");
      const person = parsePerson(body, today());
      if (body.acceptTerms !== true && body.acceptTerms !== "true") {
        invalid("Aceite a política de privacidade para criar a conta.");
      }
      const ip = clientIp(request);
      if (await blocked("register", identity.email, ip, response)) return;
      let user: User | undefined;
      let duplicate: string | null = null;
      try {
        ({ rows: [user] } = await pool.query<User>(`
          INSERT INTO app_users (
            email, google_sub, name, cpf, birth_date, phone, city, state, terms_accepted_at, email_verified_at
          )
          VALUES ($1, $2, $3, $4, $5::date, $6, $7, $8, now(), now()) RETURNING id, email
        `, [
          identity.email, identity.sub, person.name, person.cpf, person.birthDate,
          person.phone, person.city, person.state,
        ]));
      } catch (error) {
        const { code, constraint } = error as { code?: string; constraint?: string };
        if (code !== "23505") throw error;
        duplicate = constraint === "app_users_cpf_key"
          ? "Já existe uma conta com este CPF."
          : "Este e-mail ou conta Google já está cadastrado. Entre de novo com o Google.";
      }
      await throttle.record("register", identity.email, ip, Boolean(user));
      if (!user) conflict(duplicate as string);
      await setSession(request, response, user, 201);
    },

    /**
     * Liga o Google a uma conta existente com o mesmo e-mail, depois de conferir a senha dela. O
     * Google já verificou esse e-mail, então a conta passa a ter o e-mail confirmado.
     */
    async link(request: Request, response: Response) {
      const body = parseBody(request.body);
      const identity = await readTicket(body.ticket, "link");
      const { rows: [user] } = await pool.query<User>(
        "SELECT id, email FROM app_users WHERE email = $1 AND google_sub IS NULL",
        [identity.email],
      );
      if (!user) conflict("Esta conta já está ligada a uma conta Google.");
      await confirmPassword({ userId: user.id, email: user.email }, body.password, clientIp(request));
      await pool.query(`
        UPDATE app_users SET google_sub = $2, email_verified_at = COALESCE(email_verified_at, now())
        WHERE id = $1
      `, [user.id, identity.sub])
        .catch((error: { code?: string }) => {
          if (error.code === "23505") conflict("Esta conta Google já está ligada a outra conta.");
          throw error;
        });
      await setSession(request, response, user, 200);
    },

    /** Desliga o Google da conta. Só com senha definida, para a pessoa não ficar sem como entrar. */
    async unlink({ userId }: Session) {
      const { rowCount } = await pool.query(
        "UPDATE app_users SET google_sub = NULL WHERE id = $1 AND password_hash IS NOT NULL AND google_sub IS NOT NULL",
        [userId],
      );
      if (!rowCount) invalid("Defina uma senha antes de desconectar o Google.");
    },
  };
}
