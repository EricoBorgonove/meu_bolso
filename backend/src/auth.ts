import { compare, hash } from "bcryptjs";
import type { CookieOptions, Request, Response } from "express";
import { SignJWT, jwtVerify } from "jose";
import type { Pool } from "pg";
import { HttpError, invalid, notFound } from "./http.js";
import { maxPasswordBytes, passwordProblem } from "./passwords.js";
import { type AttemptKind, createThrottle, waitMessage } from "./throttle.js";
import { type PersonInput, type ProfilePatch, parsePerson } from "./people.js";
import { isId, parseBody } from "./validation.js";

const cookieName = "mb_session";
const sessionSeconds = 7 * 24 * 60 * 60;
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};
const issuer = "meu-bolso-api";
const audience = "meu-bolso-web";

export interface User {
  id: string;
  email: string;
}

/** Hoje no fuso do app, para calcular a idade. */
export function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: process.env.APP_TIME_ZONE ?? "America/Manaus" })
    .format(new Date());
}

/**
 * IP de quem usa o site. A API só é acessível pelo frontend, na rede interna, e o frontend repassa
 * o IP do visitante em x-client-ip; sem ele, vale o endereço da conexão.
 */
export function clientIp(request: Request) {
  const forwarded = request.get("x-client-ip")?.trim().slice(0, 64);
  return forwarded || request.socket.remoteAddress?.replace(/^::ffff:/, "").slice(0, 64) || "desconhecido";
}

/** Navegador de quem usa o site, repassado pelo frontend, para identificar a sessão na lista. */
function clientAgent(request: Request) {
  return request.get("x-client-user-agent")?.trim().slice(0, 300) || null;
}

export interface Session {
  userId: string;
  email: string;
  sessionId: string;
}

export type Auth = ReturnType<typeof createAuth>;

interface AuthHooks {
  /** Chamado depois de criar uma conta com e-mail e senha, para enviar a confirmação. */
  onRegistered?: (userId: string) => Promise<void>;
  /** E-mail reservado ao administrador, que não pode virar conta de usuário. */
  isReserved?: (email: string) => boolean;
  /** Login do administrador: true se o e-mail é dele e a resposta já foi dada. */
  adminLogin?: (email: string, password: string, request: Request, response: Response) => Promise<boolean>;
}

export function createAuth(pool: Pool, secret: string, hooks: AuthHooks = {}) {
  if (Buffer.byteLength(secret) < 32) {
    throw new Error("SESSION_SECRET deve ter pelo menos 32 bytes.");
  }
  const key = new TextEncoder().encode(secret);
  const dummyHash = hash("dummy-password-for-login-timing", 12);
  const throttle = createThrottle(pool);

  /** Responde 429 e devolve true quando o e-mail ou o IP excedeu o limite de tentativas. */
  async function blocked(kind: AttemptKind, email: string, ip: string, response: Response) {
    const wait = await throttle.wait(kind, email, ip);
    if (!wait) return false;
    response.set("Retry-After", String(wait));
    response.status(429).json({ error: waitMessage(wait) });
    return true;
  }

  /**
   * Abre uma sessão no banco e grava o cookie com o id dela. Conta bloqueada pelo administrador
   * responde 403, mesmo com a senha certa.
   */
  async function setSession(request: Request, response: Response, user: User, status: number) {
    const { rows: [state] } = await pool.query<{ blocked: boolean }>(
      "UPDATE app_users SET last_seen_at = now() WHERE id = $1 RETURNING blocked_at IS NOT NULL AS blocked",
      [user.id],
    );
    if (state?.blocked) {
      response.status(403).json({ error: "Esta conta está bloqueada. Fale com o administrador do Meu Bolso." });
      return;
    }
    const { rows: [session] } = await pool.query<{ id: string }>(`
      INSERT INTO sessions (user_id, user_agent, ip, expires_at)
      VALUES ($1, $2, $3, now() + make_interval(secs => $4)) RETURNING id
    `, [user.id, clientAgent(request), clientIp(request), sessionSeconds]);
    await pool.query("DELETE FROM sessions WHERE user_id = $1 AND expires_at <= now()", [user.id]);
    const token = await new SignJWT({ sid: session.id })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(user.id)
      .setIssuer(issuer)
      .setAudience(audience)
      .setIssuedAt()
      .setExpirationTime(`${sessionSeconds}s`)
      .sign(key);
    response.cookie(cookieName, token, { ...cookieOptions, maxAge: sessionSeconds * 1000 });
    response.status(status).json({ userId: user.id, email: user.email });
  }

  /**
   * Confere a assinatura do cookie e se a sessão ainda existe no banco. Atualiza o último acesso
   * no máximo a cada 5 minutos, para não gravar a cada requisição.
   */
  async function getSession(request: Request): Promise<Session | null> {
    const token = request.headers.cookie?.match(/(?:^|;\s*)mb_session=([\w.-]+)(?:;|$)/)?.[1];
    if (!token) return null;
    let userId: string;
    let sessionId: string;
    try {
      const { payload } = await jwtVerify(token, key, {
        algorithms: ["HS256"],
        issuer,
        audience,
        requiredClaims: ["exp", "sub", "sid"],
      });
      if (!isId(payload.sub) || !isId(payload.sid)) return null;
      [userId, sessionId] = [payload.sub, payload.sid];
    } catch {
      return null;
    }
    const { rows: [row] } = await pool.query<{ email: string }>(`
      WITH current AS (
        SELECT id, last_seen_at FROM sessions
        WHERE id = $1 AND user_id = $2 AND expires_at > now()
      ), touched AS (
        UPDATE sessions SET last_seen_at = now()
        WHERE id = (SELECT id FROM current WHERE last_seen_at < now() - interval '5 minutes')
      ), seen AS (
        UPDATE app_users SET last_seen_at = now()
        WHERE id = $2 AND EXISTS (SELECT 1 FROM current WHERE last_seen_at < now() - interval '5 minutes')
      )
      SELECT u.email FROM current JOIN app_users u ON u.id = $2 AND u.blocked_at IS NULL
    `, [sessionId, userId]);
    return row ? { userId, email: row.email, sessionId } : null;
  }

  /**
   * Confere a senha de quem já está logado, antes de uma ação sensível. Erros contam no mesmo
   * limite do login, para a tela não servir de atalho a quem pegou uma sessão aberta.
   */
  async function confirmPassword(session: { userId: string; email: string }, password: unknown, ip: string) {
    const wait = await throttle.wait("login", session.email, ip);
    if (wait) throw new HttpError(429, waitMessage(wait));
    if (typeof password !== "string" || !password || Buffer.byteLength(password) > maxPasswordBytes) {
      invalid("Informe a sua senha atual.");
    }
    const { rows: [user] } = await pool.query<{ password_hash: string | null }>(
      "SELECT password_hash FROM app_users WHERE id = $1",
      [session.userId],
    );
    const valid = Boolean(user?.password_hash) && await compare(password, user.password_hash as string);
    await throttle.record("login", session.email, ip, valid);
    if (!valid) invalid("A senha está incorreta.");
  }

  /** Se a conta tem senha. Contas criadas pelo Google começam sem senha. */
  async function hasPassword(userId: string) {
    const { rows: [user] } = await pool.query<{ has: boolean }>(
      "SELECT password_hash IS NOT NULL AS has FROM app_users WHERE id = $1",
      [userId],
    );
    return Boolean(user?.has);
  }

  function credentials(request: Request) {
    const email = typeof request.body?.email === "string" ? request.body.email.trim().toLowerCase() : "";
    const password = typeof request.body?.password === "string" ? request.body.password : "";
    return { email, password };
  }

  return {
    async register(request: Request, response: Response) {
      const { email, password } = credentials(request);
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        response.status(400).json({ error: "Informe um e-mail válido." });
        return;
      }
      const body = parseBody(request.body);
      const person: PersonInput = parsePerson(body, today());
      const problem = passwordProblem(password, email);
      if (problem) {
        response.status(400).json({ error: problem });
        return;
      }
      if (body.acceptTerms !== true && body.acceptTerms !== "true") {
        response.status(400).json({ error: "Aceite a política de privacidade para criar a conta." });
        return;
      }
      const ip = clientIp(request);
      if (await blocked("register", email, ip, response)) return;
      if (hooks.isReserved?.(email)) {
        await throttle.record("register", email, ip, false);
        response.status(409).json({ error: "Este e-mail já está cadastrado." });
        return;
      }
      let user: User | undefined;
      let duplicate: string | null = null;
      try {
        ({ rows: [user] } = await pool.query<User>(`
          INSERT INTO app_users (email, password_hash, name, cpf, birth_date, phone, city, state, terms_accepted_at)
          VALUES ($1, $2, $3, $4, $5::date, $6, $7, $8, now()) RETURNING id, email
        `, [
          email, await hash(password, 12), person.name, person.cpf, person.birthDate,
          person.phone, person.city, person.state,
        ]));
      } catch (error) {
        const { code, constraint } = error as { code?: string; constraint?: string };
        if (code !== "23505") throw error;
        duplicate = constraint === "app_users_cpf_key"
          ? "Já existe uma conta com este CPF."
          : "Este e-mail já está cadastrado.";
      }
      await throttle.record("register", email, ip, Boolean(user));
      if (!user) {
        response.status(409).json({ error: duplicate });
        return;
      }
      await hooks.onRegistered?.(user.id).catch((error: { code?: string; name?: string }) => {
        console.error("Falha ao preparar a confirmação de e-mail:", error.code ?? error.name);
      });
      await setSession(request, response, user, 201);
    },

    async login(request: Request, response: Response) {
      const { email, password } = credentials(request);
      if (!email || !password || email.length > 254 || Buffer.byteLength(password) > maxPasswordBytes) {
        response.status(400).json({ error: "Informe e-mail e senha válidos." });
        return;
      }
      if (await hooks.adminLogin?.(email, password, request, response)) return;
      const ip = clientIp(request);
      if (await blocked("login", email, ip, response)) return;
      const { rows: [user] } = await pool.query<User & { password_hash: string }>(
        "SELECT id, email, password_hash FROM app_users WHERE email = $1",
        [email],
      );
      const valid = await compare(password, user?.password_hash ?? await dummyHash);
      await throttle.record("login", email, ip, Boolean(user && valid));
      if (!user || !valid) {
        response.status(401).json({ error: "E-mail ou senha inválidos." });
        return;
      }
      await setSession(request, response, user, 200);
    },

    async logout(request: Request, response: Response) {
      const session = await getSession(request);
      if (session) await pool.query("DELETE FROM sessions WHERE id = $1", [session.sessionId]);
      response.cookie(cookieName, "", { ...cookieOptions, maxAge: 0 });
      response.status(204).end();
    },

    /**
     * Troca a senha e encerra as sessões dos outros aparelhos. Numa conta criada pelo Google, sem
     * senha, define a primeira senha sem pedir a atual.
     */
    async changePassword(session: Session, request: Request) {
      const body = parseBody(request.body);
      if (await hasPassword(session.userId)) {
        await confirmPassword(session, body.currentPassword, clientIp(request));
      }
      const password = typeof body.newPassword === "string" ? body.newPassword : "";
      const problem = passwordProblem(password, session.email);
      if (problem) invalid(problem);
      if (password === body.currentPassword) invalid("A nova senha deve ser diferente da atual.");
      await pool.query("UPDATE app_users SET password_hash = $2 WHERE id = $1", [
        session.userId, await hash(password, 12),
      ]);
      await pool.query("DELETE FROM sessions WHERE user_id = $1 AND id <> $2", [session.userId, session.sessionId]);
    },

    /**
     * Exclui a conta e todos os dados dela, depois de conferir a senha. As tabelas que dependem
     * de contas e cartões vão primeiro, porque essas ligações bloqueiam a exclusão (RESTRICT);
     * o resto sai em cascata com o usuário.
     */
    async deleteAccount(request: Request, response: Response) {
      const session = await getSession(request);
      if (!session) {
        response.status(401).json({ error: "Sessão inválida." });
        return;
      }
      const body = parseBody(request.body);
      if (await hasPassword(session.userId)) {
        await confirmPassword(session, body.password, clientIp(request));
      } else if (typeof body.confirm !== "string" || body.confirm.trim().toUpperCase() !== "EXCLUIR") {
        invalid("Digite EXCLUIR para confirmar.");
      }
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        for (const table of ["card_payments", "transfers", "debt_payments", "debts", "transactions", "recurrences", "investment_movements", "investment_assets"]) {
          await client.query(`DELETE FROM ${table} WHERE user_id = $1`, [session.userId]);
        }
        await client.query("DELETE FROM app_users WHERE id = $1", [session.userId]);
        await client.query("DELETE FROM auth_attempts WHERE email = $1", [session.email]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
      response.cookie(cookieName, "", { ...cookieOptions, maxAge: 0 });
      response.status(204).end();
    },

    /** Dados da conta para a tela de perfil. */
    async me(userId: string) {
      const { rows: [user] } = await pool.query(`
        SELECT id AS "userId", email, name, cpf, to_char(birth_date, 'YYYY-MM-DD') AS "birthDate",
               phone, city, state, terms_accepted_at AS "termsAcceptedAt", created_at AS "createdAt",
               password_hash IS NOT NULL AS "hasPassword", google_sub IS NOT NULL AS "googleLinked",
               email_verified_at IS NOT NULL AS "emailVerified",
               secondary_email AS "secondaryEmail",
               secondary_email_verified_at IS NOT NULL AS "secondaryEmailVerified",
               (SELECT t.email FROM auth_tokens t
                WHERE t.user_id = u.id AND t.type = 'change_email' AND t.used_at IS NULL AND t.expires_at > now()
                ORDER BY t.created_at DESC LIMIT 1) AS "pendingEmail"
        FROM app_users u WHERE id = $1
      `, [userId]);
      if (!user) notFound("Conta não encontrada.");
      return user;
    },

    async updateProfile(userId: string, patch: ProfilePatch) {
      await pool.query(`
        UPDATE app_users SET name = COALESCE($2, name), phone = COALESCE($3, phone),
                             city = COALESCE($4, city), state = COALESCE($5, state)
        WHERE id = $1
      `, [userId, patch.name ?? null, patch.phone ?? null, patch.city ?? null, patch.state ?? null]);
      return this.me(userId);
    },

    getSession,

    /** Partes usadas pelo login com Google (google.ts). */
    internals: {
      key, throttle, blocked, setSession, confirmPassword, hasPassword, clientIp,
      isReserved: (email: string) => Boolean(hooks.isReserved?.(email)),
    },

    /** Sessões abertas, a atual primeiro. */
    async listSessions({ userId, sessionId }: Session) {
      const { rows } = await pool.query(`
        SELECT id, id = $2 AS current, user_agent AS "userAgent", ip,
               created_at AS "createdAt", last_seen_at AS "lastSeenAt",
               floor(extract(epoch FROM now() - last_seen_at) / 60)::int AS "idleMinutes"
        FROM sessions WHERE user_id = $1 AND expires_at > now()
        ORDER BY id = $2 DESC, last_seen_at DESC
      `, [userId, sessionId]);
      return rows;
    },

    async revokeSession(userId: string, id: string) {
      const { rowCount } = await pool.query("DELETE FROM sessions WHERE user_id = $1 AND id = $2", [userId, id]);
      if (!rowCount) notFound("Sessão não encontrada.");
    },

    /** Encerra todas as sessões menos a atual. */
    async revokeOtherSessions({ userId, sessionId }: Session) {
      await pool.query("DELETE FROM sessions WHERE user_id = $1 AND id <> $2", [userId, sessionId]);
    },
  };
}
