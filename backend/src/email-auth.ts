import { createHash, randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import type { Request, Response } from "express";
import type { Pool } from "pg";
import { type Auth, type Session, clientIp } from "./auth.js";
import { HttpError, conflict, invalid } from "./http.js";
import type { Mailer } from "./mailer.js";
import { passwordProblem } from "./passwords.js";
import { createThrottle, waitMessage } from "./throttle.js";
import { parseBody } from "./validation.js";

type TokenType = "verify_email" | "reset_password" | "change_email" | "verify_secondary";

/** Validade de cada tipo de link, em minutos. */
export const tokenMinutes: Record<TokenType, number> = {
  verify_email: 24 * 60,
  reset_password: 30,
  change_email: 60,
  verify_secondary: 24 * 60,
};

/** Resposta do "esqueci a senha", igual exista ou não a conta. */
export const forgotMessage = "Se o e-mail estiver cadastrado, enviamos um link para redefinir a senha.";

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Token do link: 32 bytes aleatórios em base64url (43 caracteres). */
function parseToken(value: unknown) {
  return typeof value === "string" && /^[\w-]{43}$/.test(value) ? value : null;
}

/** E-mail em minúsculas, ou erro 400. */
function parseEmail(value: unknown) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) invalid("Informe um e-mail válido.");
  return email;
}

interface TokenRow {
  id: string;
  type: TokenType;
  user_id: string;
  /** Endereço levado pelo link (troca de e-mail e e-mail secundário). */
  target: string | null;
  email: string;
  name: string;
  used: boolean;
  live: boolean;
  verified: boolean;
  secondary_email: string | null;
  secondary_verified: boolean;
}

/** Verificação de e-mail, troca de e-mail, e-mail secundário e recuperação de senha por links. */
export function createEmailAuth(pool: Pool, mailer: Mailer, auth: Auth) {
  const throttle = createThrottle(pool);
  const { confirmPassword, hasPassword, isReserved } = auth.internals;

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
  async function issue(userId: string, type: TokenType, target: string | null = null) {
    const token = randomBytes(32).toString("base64url");
    await pool.query(`
      WITH removed AS (
        DELETE FROM auth_tokens
        WHERE (user_id = $1 AND type = $2) OR expires_at < now() - interval '1 day'
      )
      INSERT INTO auth_tokens (user_id, type, token_hash, expires_at, email)
      VALUES ($1, $2, $3, now() + make_interval(mins => $4), $5)
    `, [userId, type, hashToken(token), tokenMinutes[type], target]);
    return token;
  }

  async function find(token: string, types: TokenType[]) {
    const { rows: [row] } = await pool.query<TokenRow>(`
      SELECT t.id, t.type, t.user_id, t.email AS target, u.email, u.name,
             t.used_at IS NOT NULL AS used, t.expires_at > now() AS live,
             u.email_verified_at IS NOT NULL AS verified,
             u.secondary_email, u.secondary_email_verified_at IS NOT NULL AS secondary_verified
      FROM auth_tokens t JOIN app_users u ON u.id = t.user_id
      WHERE t.token_hash = $1 AND t.type = ANY($2)
    `, [hashToken(token), types]);
    return row ?? null;
  }

  /** Marca o link como usado; só um pedido consegue, mesmo se dois chegarem juntos. */
  async function consume(id: string, client: Pick<Pool, "query"> = pool) {
    const { rowCount } = await client.query(
      "UPDATE auth_tokens SET used_at = now() WHERE id = $1 AND used_at IS NULL AND expires_at > now()",
      [id],
    );
    return rowCount === 1;
  }

  /** Roda as consultas numa transação. */
  async function transaction<T>(work: (client: Pick<Pool, "query">) => Promise<T>) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await work(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  const expired = () => new HttpError(410, "Este link expirou. Peça um novo.");
  const unknown = () => new HttpError(400, "Este link é inválido ou já foi usado.");
  const isUnique = (error: unknown) => (error as { code?: string }).code === "23505";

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
    const row = await find(token, ["reset_password"]);
    if (!row || row.used) throw unknown();
    if (!row.live) throw expired();
    return row;
  }

  /** Senha atual para trocar e-mails; contas só com Google não têm senha para conferir. */
  async function confirmOwner(session: Session, request: Request) {
    if (await hasPassword(session.userId)) {
      await confirmPassword(session, parseBody(request.body).password, clientIp(request));
    }
  }

  /** E-mail principal de outra conta (ou do administrador)? */
  async function takenByOther(email: string, userId: string) {
    if (isReserved(email)) return true;
    const { rowCount } = await pool.query("SELECT 1 FROM app_users WHERE email = $1 AND id <> $2", [email, userId]);
    return Boolean(rowCount);
  }

  /** Confirma o e-mail principal da conta. */
  async function confirmPrimary(row: TokenRow) {
    if (!(await consume(row.id))) throw unknown();
    await pool.query(
      "UPDATE app_users SET email_verified_at = COALESCE(email_verified_at, now()) WHERE id = $1",
      [row.user_id],
    );
    return { status: "verified" };
  }

  /**
   * Troca o e-mail principal pelo do link e o deixa confirmado. Se o novo era o secundário, o
   * secundário sai. Os links de redefinição pendentes, do e-mail antigo, deixam de valer.
   */
  async function confirmChange(row: TokenRow) {
    const target = row.target as string;
    try {
      await transaction(async (client) => {
        if (!(await consume(row.id, client))) throw unknown();
        await client.query(`
          UPDATE app_users SET email = $2, email_verified_at = now(),
            secondary_email = CASE WHEN secondary_email = $2 THEN NULL ELSE secondary_email END,
            secondary_email_verified_at = CASE WHEN secondary_email = $2 THEN NULL ELSE secondary_email_verified_at END
          WHERE id = $1
        `, [row.user_id, target]);
        await client.query(
          "DELETE FROM auth_tokens WHERE user_id = $1 AND type IN ('reset_password', 'verify_email')",
          [row.user_id],
        );
      });
    } catch (error) {
      if (isUnique(error)) conflict("Este e-mail já está cadastrado em outra conta.");
      throw error;
    }
    mailer.sendEmailChangedNotice(row.email, row.name, target);
    return { status: "changed", email: target };
  }

  /** Confirma o e-mail secundário, se o link ainda for do secundário atual. */
  async function confirmSecondary(row: TokenRow) {
    if (row.target !== row.secondary_email) throw unknown();
    try {
      await transaction(async (client) => {
        if (!(await consume(row.id, client))) throw unknown();
        await client.query(
          "UPDATE app_users SET secondary_email_verified_at = now() WHERE id = $1 AND secondary_email = $2",
          [row.user_id, row.target],
        );
      });
    } catch (error) {
      if (isUnique(error)) conflict("Este e-mail já é o e-mail secundário de outra conta.");
      throw error;
    }
    return { status: "secondary", email: row.target };
  }

  /** Link já usado, mas cujo efeito está valendo: responde como sucesso (veja verify). */
  function alreadyDone(row: TokenRow) {
    if (row.type === "verify_email") return row.verified;
    if (row.type === "change_email") return row.email === row.target;
    return row.secondary_verified && row.secondary_email === row.target;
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
     * Abre um link de confirmação: do e-mail da conta, de troca de e-mail ou do e-mail secundário.
     * Um link já usado cujo efeito está valendo responde como sucesso, com status "already":
     * alguns serviços de e-mail abrem os links antes da pessoa, para checar se são seguros.
     */
    async verify(request: Request) {
      const token = parseToken(parseBody(request.body).token);
      const row = token ? await find(token, ["verify_email", "change_email", "verify_secondary"]) : null;
      await limit("link", row?.email ?? "", clientIp(request));
      if (!row) throw unknown();
      if (row.used || (row.type === "verify_email" && row.verified)) {
        if (alreadyDone(row)) return { status: "already", kind: row.type };
        throw unknown();
      }
      if (!row.live) throw expired();
      if (row.type === "change_email") return { ...(await confirmChange(row)), kind: row.type };
      if (row.type === "verify_secondary") return { ...(await confirmSecondary(row)), kind: row.type };
      return { ...(await confirmPrimary(row)), kind: row.type };
    },

    /** Pede a troca do e-mail principal: envia o link ao novo endereço, que só vale depois de aberto. */
    async requestChange(session: Session, request: Request) {
      const email = parseEmail(parseBody(request.body).email);
      if (email === session.email) invalid("Este já é o e-mail da sua conta.");
      await confirmOwner(session, request);
      if (await takenByOther(email, session.userId)) conflict("Este e-mail já está cadastrado em outra conta.");
      await limit("mail", session.email, clientIp(request));
      const { rows: [user] } = await pool.query<{ name: string }>("SELECT name FROM app_users WHERE id = $1", [session.userId]);
      mailer.sendEmailChangeConfirmation(email, user.name, await issue(session.userId, "change_email", email));
    },

    /** Desiste da troca pendente. */
    async cancelChange({ userId }: Session) {
      await pool.query("DELETE FROM auth_tokens WHERE user_id = $1 AND type = 'change_email'", [userId]);
    },

    /** Define (ou troca) o e-mail secundário, pendente até a confirmação pelo link. */
    async setSecondary(session: Session, request: Request) {
      const email = parseEmail(parseBody(request.body).email);
      if (email === session.email) invalid("O e-mail secundário deve ser diferente do principal.");
      await confirmOwner(session, request);
      if (await takenByOther(email, session.userId)) conflict("Este e-mail já está cadastrado em outra conta.");
      await limit("mail", session.email, clientIp(request));
      const { rows: [user] } = await pool.query<{ name: string; same: boolean }>(`
        UPDATE app_users SET secondary_email = $2,
          secondary_email_verified_at = CASE WHEN secondary_email = $2 THEN secondary_email_verified_at END
        WHERE id = $1 RETURNING name, secondary_email_verified_at IS NOT NULL AS same
      `, [session.userId, email]);
      if (user.same) invalid("Este e-mail secundário já está confirmado.");
      mailer.sendSecondaryVerification(email, user.name, await issue(session.userId, "verify_secondary", email));
    },

    async removeSecondary({ userId }: Session) {
      await pool.query(
        "UPDATE app_users SET secondary_email = NULL, secondary_email_verified_at = NULL WHERE id = $1",
        [userId],
      );
      await pool.query("DELETE FROM auth_tokens WHERE user_id = $1 AND type = 'verify_secondary'", [userId]);
    },

    /**
     * Pedido de recuperação de senha, pelo e-mail principal ou pelo secundário confirmado; o link
     * vai para o endereço informado. A resposta é sempre a mesma e o e-mail sai em segundo plano,
     * para não revelar se a conta existe. Contas só com Google recebem um aviso, sem link.
     */
    async forgot(request: Request) {
      const email = parseEmail(parseBody(request.body).email);
      await limit("mail", email, clientIp(request));
      const { rows: [user] } = await pool.query<{ id: string; name: string; has_password: boolean }>(`
        SELECT id, name, password_hash IS NOT NULL AS has_password FROM app_users
        WHERE email = $1 OR (secondary_email = $1 AND secondary_email_verified_at IS NOT NULL)
        ORDER BY email = $1 DESC LIMIT 1
      `, [email]);
      if (user?.has_password) {
        mailer.sendPasswordResetEmail(email, user.name, await issue(user.id, "reset_password", email));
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
     * Define a nova senha pelo link: confere a força antes de gastar o link, grava o hash e encerra
     * todas as sessões abertas da conta. Se o link foi enviado ao e-mail principal, ele fica
     * confirmado (o link chegou nele).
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

      await transaction(async (client) => {
        if (!(await consume(row.id, client))) throw unknown();
        await client.query(`
          UPDATE app_users SET password_hash = $2,
            email_verified_at = CASE WHEN email = $3 THEN COALESCE(email_verified_at, now()) ELSE email_verified_at END
          WHERE id = $1
        `, [row.user_id, passwordHash, row.target]);
        await client.query("DELETE FROM sessions WHERE user_id = $1", [row.user_id]);
      });
      // Conta como login certo: zera os erros de senha anteriores, que bloqueariam a nova senha.
      await throttle.record("login", row.email, ip, true);
      response.status(204).end();
    },
  };
}
