import { createHash, randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import type { Request, Response } from "express";
import type { Pool } from "pg";
import { type Session, clientIp } from "./auth.js";
import { HttpError, invalid } from "./http.js";
import type { Mailer } from "./mailer.js";
import { passwordProblem } from "./passwords.js";
import { createThrottle, waitMessage } from "./throttle.js";
import { parseBody } from "./validation.js";

type TokenType = "verify_email" | "reset_password";

/** Validade de cada tipo de link, em minutos. */
export const tokenMinutes: Record<TokenType, number> = {
  verify_email: 24 * 60,
  reset_password: 30,
};

/** Resposta do "esqueci a senha", igual exista ou não a conta. */
export const forgotMessage = "Se o e-mail estiver cadastrado, enviamos um link para redefinir a senha.";

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Token do link: 32 bytes aleatórios em base64url (43 caracteres). */
function parseToken(value: unknown) {
  return typeof value === "string" && /^[\w-]{43}$/.test(value) ? value : null;
}

interface TokenRow {
  id: string;
  user_id: string;
  email: string;
  used: boolean;
  live: boolean;
  verified: boolean;
}

/** Verificação de e-mail e recuperação de senha por links enviados por e-mail. */
export function createEmailAuth(pool: Pool, mailer: Mailer) {
  const throttle = createThrottle(pool);

  /** Responde 429 quando o limite de envios ou de usos de link foi atingido. */
  async function limit(kind: "mail" | "link", email: string, ip: string) {
    const wait = await throttle.countedWait(kind, email, ip);
    if (wait) throw new HttpError(429, waitMessage(wait), wait);
    await throttle.record(kind, email, ip, true);
  }

  /**
   * Gera um link novo e invalida os anteriores do mesmo tipo. Aproveita para apagar links
   * vencidos há mais de um dia, de qualquer conta.
   */
  async function issue(userId: string, type: TokenType) {
    const token = randomBytes(32).toString("base64url");
    await pool.query(`
      WITH removed AS (
        DELETE FROM auth_tokens
        WHERE (user_id = $1 AND type = $2) OR expires_at < now() - interval '1 day'
      )
      INSERT INTO auth_tokens (user_id, type, token_hash, expires_at)
      VALUES ($1, $2, $3, now() + make_interval(mins => $4))
    `, [userId, type, hashToken(token), tokenMinutes[type]]);
    return token;
  }

  async function find(token: string, type: TokenType) {
    const { rows: [row] } = await pool.query<TokenRow>(`
      SELECT t.id, t.user_id, u.email, t.used_at IS NOT NULL AS used, t.expires_at > now() AS live,
             u.email_verified_at IS NOT NULL AS verified
      FROM auth_tokens t JOIN app_users u ON u.id = t.user_id
      WHERE t.token_hash = $1 AND t.type = $2
    `, [hashToken(token), type]);
    return row ?? null;
  }

  /** Marca o link como usado; só um pedido consegue, mesmo se dois chegarem juntos. */
  async function consume(id: string) {
    const { rowCount } = await pool.query(
      "UPDATE auth_tokens SET used_at = now() WHERE id = $1 AND used_at IS NULL AND expires_at > now()",
      [id],
    );
    return rowCount === 1;
  }

  const expired = () => new HttpError(410, "Este link expirou. Peça um novo.");
  const unknown = () => new HttpError(400, "Este link é inválido ou já foi usado.");

  /** Envia o link de confirmação, se o e-mail ainda não foi confirmado. */
  async function sendVerification(userId: string) {
    const { rows: [user] } = await pool.query<{ email: string; name: string }>(
      "SELECT email, name FROM app_users WHERE id = $1 AND email_verified_at IS NULL",
      [userId],
    );
    if (!user) return;
    mailer.sendVerificationEmail(user.email, user.name, await issue(userId, "verify_email"));
  }

  /** Confere um link de redefinição ainda não usado, antes de mostrar o formulário. */
  async function liveReset(token: string) {
    const row = await find(token, "reset_password");
    if (!row || row.used) throw unknown();
    if (!row.live) throw expired();
    return row;
  }

  return {
    sendVerification,

    /** Reenvia a confirmação para quem está logado e ainda não confirmou o e-mail. */
    async resend(session: Session, request: Request) {
      const { rows: [user] } = await pool.query<{ verified: boolean }>(
        "SELECT email_verified_at IS NOT NULL AS verified FROM app_users WHERE id = $1",
        [session.userId],
      );
      if (user?.verified) invalid("Seu e-mail já está confirmado.");
      await limit("mail", session.email, clientIp(request));
      await sendVerification(session.userId);
    },

    /**
     * Confirma o e-mail pelo link. Um link já usado numa conta confirmada responde como sucesso:
     * alguns serviços de e-mail abrem os links antes da pessoa, para checar se são seguros.
     */
    async verify(request: Request) {
      const token = parseToken(parseBody(request.body).token);
      const row = token ? await find(token, "verify_email") : null;
      await limit("link", row?.email ?? "", clientIp(request));
      if (!row) throw unknown();
      if (row.used || row.verified) {
        if (row.verified) return { status: "already" };
        throw unknown();
      }
      if (!row.live) throw expired();
      if (!(await consume(row.id))) throw unknown();
      await pool.query(
        "UPDATE app_users SET email_verified_at = COALESCE(email_verified_at, now()) WHERE id = $1",
        [row.user_id],
      );
      return { status: "verified" };
    },

    /**
     * Pedido de recuperação de senha. A resposta é sempre a mesma e o e-mail sai em segundo plano,
     * para não revelar se a conta existe. Contas só com Google recebem um aviso, sem link.
     */
    async forgot(request: Request) {
      const raw = parseBody(request.body).email;
      const email = typeof raw === "string" ? raw.trim().toLowerCase() : "";
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) invalid("Informe um e-mail válido.");
      await limit("mail", email, clientIp(request));
      const { rows: [user] } = await pool.query<{ id: string; name: string; has_password: boolean }>(
        "SELECT id, name, password_hash IS NOT NULL AS has_password FROM app_users WHERE email = $1",
        [email],
      );
      if (user?.has_password) {
        mailer.sendPasswordResetEmail(email, user.name, await issue(user.id, "reset_password"));
      } else if (user) {
        mailer.sendGoogleAccountNotice(email, user.name);
      }
      return { message: forgotMessage };
    },

    /** Confere o link de redefinição sem usá-lo. Devolve o e-mail, para o gerenciador de senhas. */
    async checkReset(request: Request) {
      const token = parseToken(parseBody(request.body).token);
      await limit("link", "", clientIp(request));
      if (!token) throw unknown();
      const { email } = await liveReset(token);
      return { email };
    },

    /**
     * Define a nova senha pelo link: confere a força antes de gastar o link, grava o hash, confirma
     * o e-mail (o link chegou nele) e encerra todas as sessões abertas da conta.
     */
    async reset(request: Request, response: Response) {
      const body = parseBody(request.body);
      const token = parseToken(body.token);
      const ip = clientIp(request);
      await limit("link", "", ip);
      if (!token) throw unknown();
      const row = await liveReset(token);
      const password = typeof body.password === "string" ? body.password : "";
      const problem = passwordProblem(password, row.email);
      if (problem) invalid(problem);
      const passwordHash = await hash(password, 12);

      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const { rowCount } = await client.query(
          "UPDATE auth_tokens SET used_at = now() WHERE id = $1 AND used_at IS NULL AND expires_at > now()",
          [row.id],
        );
        if (rowCount !== 1) throw unknown();
        await client.query(`
          UPDATE app_users SET password_hash = $2, email_verified_at = COALESCE(email_verified_at, now())
          WHERE id = $1
        `, [row.user_id, passwordHash]);
        await client.query("DELETE FROM sessions WHERE user_id = $1", [row.user_id]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
      // Conta como login certo: zera os erros de senha anteriores, que bloqueariam a nova senha.
      await throttle.record("login", row.email, ip, true);
      response.status(204).end();
    },
  };
}
