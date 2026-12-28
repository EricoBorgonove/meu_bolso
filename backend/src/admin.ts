import { compare } from "bcryptjs";
import type { CookieOptions, Request, Response } from "express";
import { SignJWT, jwtVerify } from "jose";
import type { Pool } from "pg";
import { checkSiteTicket } from "./admin-site.js";
import { type Auth, clientIp } from "./auth.js";
import { HttpError, invalid, notFound } from "./http.js";
import { decodeBase32, matchTotp } from "./totp.js";
import { isId, parseBody } from "./validation.js";

/**
 * Administrador único, configurado só pelo ambiente da API: ADMIN_EMAIL, ADMIN_PASSWORD_HASH (hash
 * bcrypt em base64url, gerado por `node dist/admin-setup.js`) e ADMIN_TOTP_SECRET (base32). Sem os
 * três, não há administrador. Um valor faltando ou malformado impede a API de subir.
 */
export function adminConfig(env = process.env) {
  const email = env.ADMIN_EMAIL?.trim().toLowerCase();
  const encodedHash = env.ADMIN_PASSWORD_HASH?.trim();
  const secret = env.ADMIN_TOTP_SECRET?.trim();
  if (!email && !encodedHash && !secret) return null;
  if (!email || !encodedHash || !secret) {
    throw new Error("Defina ADMIN_EMAIL, ADMIN_PASSWORD_HASH e ADMIN_TOTP_SECRET juntos (ou nenhum deles).");
  }
  const passwordHash = Buffer.from(encodedHash, "base64url").toString("utf8");
  if (!/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(passwordHash)) {
    throw new Error("ADMIN_PASSWORD_HASH inválido. Gere de novo com node dist/admin-setup.js.");
  }
  const totpKey = decodeBase32(secret);
  if (totpKey.length < 16) throw new Error("ADMIN_TOTP_SECRET curto demais.");
  return { email, passwordHash, totpKey };
}

type AdminConfig = NonNullable<ReturnType<typeof adminConfig>>;

const cookieName = "mb_admin";
const sessionSeconds = 8 * 60 * 60;
const idleMinutes = 30;
const ticketAudience = "meu-bolso-admin-mfa";
const sessionAudience = "meu-bolso-admin";
const issuer = "meu-bolso-api";
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/",
};

/** Limites do login do administrador: erros de senha ou de código. */
export const adminLimits = {
  /** Erros a partir do mesmo IP. */
  perIp: { max: 5, minutes: 15 },
  /** Erros de qualquer IP: freia ataques distribuídos. */
  total: { max: 20, minutes: 15 },
};

/** CPF com o meio escondido: 123.***.***-09. */
const maskedCpf = "substr(u.cpf, 1, 3) || '.***.***-' || substr(u.cpf, 10, 2)";

/** Colunas de cada conta no painel: dados cadastrais e de uso, nunca valores financeiros. */
const userColumns = `
  u.id, u.name, u.email, u.email_verified_at IS NOT NULL AS "emailVerified",
  u.secondary_email AS "secondaryEmail", u.secondary_email_verified_at IS NOT NULL AS "secondaryEmailVerified",
  u.phone, u.city, u.state, ${maskedCpf} AS cpf,
  date_part('year', age(u.birth_date))::int AS age,
  u.created_at AS "createdAt", u.last_seen_at AS "lastSeenAt", u.blocked_at AS "blockedAt",
  u.google_sub IS NOT NULL AS google, u.password_hash IS NOT NULL AS "hasPassword",
  (SELECT count(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > now())::int AS sessions,
  json_build_object(
    'accounts', (SELECT count(*) FROM accounts x WHERE x.user_id = u.id),
    'cards', (SELECT count(*) FROM credit_cards x WHERE x.user_id = u.id),
    'transactions', (SELECT count(*) FROM transactions x WHERE x.user_id = u.id),
    'recurrences', (SELECT count(*) FROM recurrences x WHERE x.user_id = u.id),
    'investmentAccounts', (SELECT count(*) FROM investment_accounts x WHERE x.user_id = u.id)
  ) AS counts
`;

const statuses = {
  all: "TRUE",
  active: "u.last_seen_at > now() - interval '30 days' AND u.blocked_at IS NULL",
  inactive: "(u.last_seen_at IS NULL OR u.last_seen_at <= now() - interval '30 days') AND u.blocked_at IS NULL",
  unverified: "u.email_verified_at IS NULL",
  blocked: "u.blocked_at IS NOT NULL",
} as const;

export type Admin = ReturnType<typeof createAdmin>;

export function createAdmin(
  pool: Pool,
  auth: Auth,
  sendVerification: (userId: string) => Promise<void>,
  config: AdminConfig | null,
  timeZone: string,
  /** Site cujo painel também abre a sessão (admin-site.ts), ou null. */
  siteUrl: string | null,
) {
  const { key } = auth.internals;

  async function audit(action: string, request: Request, target?: { id: string; email: string } | null, details?: string) {
    await pool.query(
      "INSERT INTO admin_audit (action, target_user_id, target_email, details, ip) VALUES ($1, $2, $3, $4, $5)",
      [action, target?.id ?? null, target?.email ?? null, details?.slice(0, 300) ?? null, clientIp(request)],
    );
  }

  /** Segundos até poder tentar de novo, ou 0. */
  async function wait(ip: string) {
    const { rows: [row] } = await pool.query<{ wait: number }>(`
      WITH failures AS (
        SELECT ip, created_at FROM auth_attempts
        WHERE kind = 'admin' AND NOT succeeded AND created_at > now() - make_interval(mins => $2)
      ), by_ip AS (
        SELECT created_at FROM failures WHERE ip = $1 ORDER BY created_at DESC LIMIT $3
      ), total AS (
        SELECT created_at FROM failures ORDER BY created_at DESC LIMIT $4
      )
      SELECT ceil(greatest(
        CASE WHEN (SELECT count(*) FROM by_ip) >= $3
          THEN extract(epoch FROM (SELECT min(created_at) FROM by_ip) + make_interval(mins => $2) - now()) ELSE 0 END,
        CASE WHEN (SELECT count(*) FROM total) >= $4
          THEN extract(epoch FROM (SELECT min(created_at) FROM total) + make_interval(mins => $2) - now()) ELSE 0 END
      ))::int AS wait
    `, [ip, adminLimits.perIp.minutes, adminLimits.perIp.max, adminLimits.total.max]);
    return Math.max(0, row.wait);
  }

  async function guard(ip: string) {
    const seconds = await wait(ip);
    if (seconds) {
      const minutes = Math.max(1, Math.ceil(seconds / 60));
      throw new HttpError(429, `Muitas tentativas. Tente de novo em ${minutes} ${minutes === 1 ? "minuto" : "minutos"}.`, seconds);
    }
  }

  async function record(email: string, ip: string, succeeded: boolean) {
    await pool.query(
      "INSERT INTO auth_attempts (kind, email, ip, succeeded) VALUES ('admin', $1, $2, $3)",
      [email, ip, succeeded],
    );
  }

  async function openSession(request: Request, response: Response, viaSite = false) {
    const { rows: [session] } = await pool.query<{ id: string }>(`
      INSERT INTO admin_sessions (user_agent, ip, expires_at)
      VALUES ($1, $2, now() + make_interval(secs => $3)) RETURNING id
    `, [request.get("x-client-user-agent")?.slice(0, 300) ?? null, clientIp(request), sessionSeconds]);
    await pool.query("DELETE FROM admin_sessions WHERE expires_at <= now() OR last_seen_at < now() - interval '1 day'");
    const token = await new SignJWT({ sid: session.id, site: viaSite })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer(issuer)
      .setAudience(sessionAudience)
      .setIssuedAt()
      .setExpirationTime(`${sessionSeconds}s`)
      .sign(key);
    await audit(viaSite ? "login_site" : "login", request);
    response.cookie(cookieName, token, { ...cookieOptions, maxAge: sessionSeconds * 1000 });
  }

  async function findUser(request: Request) {
    const id = String(request.params.id);
    if (!isId(id)) notFound("Conta não encontrada.");
    const { rows: [user] } = await pool.query<{ id: string; email: string }>(
      "SELECT id, email FROM app_users WHERE id = $1",
      [id.toLowerCase()],
    );
    return user ?? notFound("Conta não encontrada.");
  }

  return {
    enabled: Boolean(config),

    /** E-mail reservado ao administrador: ninguém pode cadastrá-lo como conta de usuário. */
    isReserved(email: string) {
      return Boolean(config) && email === config!.email;
    },

    /**
     * Primeira etapa do login, chamada pelo login comum quando o e-mail é o do administrador.
     * Senha certa não abre sessão: devolve uma ficha de 5 minutos para a etapa do código.
     */
    async passwordStep(password: string, request: Request, response: Response) {
      const admin = config!;
      const ip = clientIp(request);
      await guard(ip);
      const valid = await compare(password, admin.passwordHash);
      await record(admin.email, ip, valid);
      if (!valid) {
        await audit("login_senha_errada", request);
        response.status(401).json({ error: "E-mail ou senha inválidos." });
        return;
      }
      const ticket = await new SignJWT({})
        .setProtectedHeader({ alg: "HS256" })
        .setIssuer(issuer)
        .setAudience(ticketAudience)
        .setIssuedAt()
        .setExpirationTime("5m")
        .sign(key);
      response.status(200).json({ admin: true, ticket });
    },

    /** Segunda etapa: confere o código do autenticador (uma vez só) e abre a sessão. */
    async totpStep(request: Request, response: Response) {
      if (!config) throw new HttpError(404, "Não encontrado.");
      const ip = clientIp(request);
      await guard(ip);
      const body = parseBody(request.body);
      try {
        await jwtVerify(String(body.ticket ?? ""), key, { algorithms: ["HS256"], issuer, audience: ticketAudience });
      } catch {
        throw new HttpError(401, "A etapa do código expirou. Entre de novo com e-mail e senha.");
      }
      const step = matchTotp(config.totpKey, String(body.code ?? "").replace(/\s/g, ""));
      const fresh = step !== null && (await pool.query(
        "UPDATE admin_state SET last_totp_step = $1 WHERE id = 1 AND last_totp_step < $1",
        [step],
      )).rowCount === 1;
      await record(config.email, ip, fresh);
      if (!fresh) {
        await audit("login_codigo_errado", request);
        throw new HttpError(401, "Código inválido. Confira o aplicativo autenticador e tente de novo.");
      }
      await openSession(request, response);
      response.status(200).json({ admin: true });
    },

    /** Entrada pelo painel do site: troca o bilhete, que ele confere, pela sessão. */
    async siteStep(request: Request, response: Response) {
      if (!siteUrl) throw new HttpError(404, "Não encontrado.");
      const result = await checkSiteTicket(siteUrl, String(parseBody(request.body).ticket ?? ""));
      if (result === "unavailable") throw new HttpError(424, "O site não respondeu. Abra o Meu Bolso pelo painel de novo.");
      if (result === "refused") throw new HttpError(401, "Este acesso venceu ou já foi usado. Abra o Meu Bolso pelo painel de novo.");
      await openSession(request, response, true);
      response.status(200).json({ admin: true });
    },

    /**
     * Sessão do administrador: assinatura do cookie, linha no banco, validade de 8 horas e no
     * máximo 30 minutos parada. Atualiza o último uso no máximo a cada minuto.
     */
    async session(request: Request) {
      if (!config && !siteUrl) return null;
      const token = request.headers.cookie?.match(/(?:^|;\s*)mb_admin=([\w.-]+)(?:;|$)/)?.[1];
      if (!token) return null;
      let sessionId: string;
      let viaSite: boolean;
      try {
        const { payload } = await jwtVerify(token, key, {
          algorithms: ["HS256"], issuer, audience: sessionAudience, requiredClaims: ["exp", "sid"],
        });
        if (!isId(payload.sid)) return null;
        sessionId = payload.sid;
        viaSite = payload.site === true;
      } catch {
        return null;
      }
      // Uma das entradas foi desligada no ambiente: as sessões abertas por ela não valem mais.
      if (viaSite ? !siteUrl : !config) return null;
      const { rows: [row] } = await pool.query<{ id: string }>(`
        WITH current AS (
          SELECT id, last_seen_at FROM admin_sessions
          WHERE id = $1 AND expires_at > now() AND last_seen_at > now() - make_interval(mins => $2)
        ), touched AS (
          UPDATE admin_sessions SET last_seen_at = now()
          WHERE id = (SELECT id FROM current WHERE last_seen_at < now() - interval '1 minute')
        )
        SELECT id FROM current
      `, [sessionId, idleMinutes]);
      return row ? { sessionId, viaSite } : null;
    },

    /** Quem entrou pelo painel do site volta para ele: returnTo é o endereço. */
    async logout(request: Request, response: Response) {
      const session = await this.session(request);
      if (session) {
        await pool.query("DELETE FROM admin_sessions WHERE id = $1", [session.sessionId]);
        await audit("logout", request);
      }
      response.cookie(cookieName, "", { ...cookieOptions, maxAge: 0 });
      if (session?.viaSite) response.status(200).json({ returnTo: `${siteUrl}/admin` });
      else response.status(204).end();
    },

    /** Números gerais. Ativa = usada nos últimos 30 dias. */
    async overview() {
      const { rows: [totals] } = await pool.query(`
        SELECT count(*)::int AS total,
          count(*) FILTER (WHERE last_seen_at > now() - interval '1 day')::int AS "active1",
          count(*) FILTER (WHERE last_seen_at > now() - interval '7 days')::int AS "active7",
          count(*) FILTER (WHERE last_seen_at > now() - interval '30 days')::int AS "active30",
          count(*) FILTER (WHERE created_at > now() - interval '30 days')::int AS "new30",
          count(*) FILTER (WHERE email_verified_at IS NOT NULL)::int AS verified,
          count(*) FILTER (WHERE google_sub IS NOT NULL)::int AS google,
          count(*) FILTER (WHERE secondary_email_verified_at IS NOT NULL)::int AS "withSecondary",
          count(*) FILTER (WHERE blocked_at IS NOT NULL)::int AS blocked,
          (SELECT count(*) FROM sessions WHERE expires_at > now())::int AS "openSessions",
          (SELECT count(*) FROM auth_attempts
           WHERE kind = 'login' AND NOT succeeded AND created_at > now() - interval '1 day')::int AS "failedLogins24h"
        FROM app_users
      `);
      const { rows: signups } = await pool.query(`
        SELECT to_char(month, 'YYYY-MM') AS month, count(u.id)::int AS count
        FROM generate_series(
          date_trunc('month', now() AT TIME ZONE $1) - interval '11 months',
          date_trunc('month', now() AT TIME ZONE $1), interval '1 month'
        ) AS month
        LEFT JOIN app_users u ON date_trunc('month', u.created_at AT TIME ZONE $1) = month
        GROUP BY month ORDER BY month
      `, [timeZone]);
      const { rows: states } = await pool.query(
        "SELECT state, count(*)::int AS count FROM app_users GROUP BY state ORDER BY count DESC, state",
      );
      return { ...totals, signups, states };
    },

    /** Lista de contas, com busca por nome ou e-mail, filtro de situação e páginas de 25. */
    async users(request: Request) {
      const q = typeof request.query.q === "string" ? request.query.q.trim().slice(0, 100) : "";
      const status = typeof request.query.status === "string" && request.query.status in statuses
        ? request.query.status as keyof typeof statuses
        : "all";
      const page = Math.max(1, Math.min(10_000, Number.parseInt(String(request.query.page ?? "1"), 10) || 1));
      const pageSize = 25;
      const pattern = `%${q.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
      const where = `(${statuses[status]}) AND ($1 = '' OR u.name ILIKE $2 OR u.email ILIKE $2)`;
      const [{ rows: users }, { rows: [{ total }] }] = await Promise.all([
        pool.query(`
          SELECT ${userColumns} FROM app_users u WHERE ${where}
          ORDER BY u.last_seen_at DESC NULLS LAST, u.created_at DESC LIMIT $3 OFFSET $4
        `, [q, pattern, pageSize, (page - 1) * pageSize]),
        pool.query<{ total: number }>(`SELECT count(*)::int AS total FROM app_users u WHERE ${where}`, [q, pattern]),
      ]);
      return { users, total, page, pageSize, status, q };
    },

    /** Uma conta, com aparelhos conectados e o que o administrador já fez nela. Fica registrado. */
    async user(request: Request) {
      const target = await findUser(request);
      const [{ rows: [user] }, { rows: sessions }, { rows: history }, { rows: [attempts] }] = await Promise.all([
        pool.query(`SELECT ${userColumns}, u.terms_accepted_at AS "termsAcceptedAt" FROM app_users u WHERE u.id = $1`, [target.id]),
        pool.query(`
          SELECT user_agent AS "userAgent", ip, created_at AS "createdAt", last_seen_at AS "lastSeenAt"
          FROM sessions WHERE user_id = $1 AND expires_at > now() ORDER BY last_seen_at DESC
        `, [target.id]),
        pool.query(`
          SELECT id, action, details, ip, created_at AS "createdAt" FROM admin_audit
          WHERE target_user_id = $1 ORDER BY created_at DESC LIMIT 20
        `, [target.id]),
        pool.query(`
          SELECT count(*) FILTER (WHERE NOT succeeded)::int AS failed
          FROM auth_attempts WHERE kind = 'login' AND email = $1 AND created_at > now() - interval '1 day'
        `, [target.email]),
      ]);
      await audit("ver_conta", request, target);
      return { ...user, sessionList: sessions, history, failedLogins24h: attempts.failed };
    },

    /** Bloqueia a conta: encerra as sessões e impede novos logins até ser desbloqueada. */
    async block(request: Request) {
      const target = await findUser(request);
      const reason = String(parseBody(request.body).reason ?? "").trim().slice(0, 200);
      if (!reason) invalid("Informe o motivo do bloqueio.");
      const { rowCount } = await pool.query(
        "UPDATE app_users SET blocked_at = now() WHERE id = $1 AND blocked_at IS NULL",
        [target.id],
      );
      if (!rowCount) invalid("A conta já está bloqueada.");
      await pool.query("DELETE FROM sessions WHERE user_id = $1", [target.id]);
      await audit("bloquear", request, target, reason);
    },

    async unblock(request: Request) {
      const target = await findUser(request);
      const { rowCount } = await pool.query(
        "UPDATE app_users SET blocked_at = NULL WHERE id = $1 AND blocked_at IS NOT NULL",
        [target.id],
      );
      if (!rowCount) invalid("A conta não está bloqueada.");
      await audit("desbloquear", request, target);
    },

    async revokeSessions(request: Request) {
      const target = await findUser(request);
      const { rowCount } = await pool.query("DELETE FROM sessions WHERE user_id = $1", [target.id]);
      await audit("encerrar_sessoes", request, target, `${rowCount ?? 0} sessão(ões)`);
    },

    async resendVerification(request: Request) {
      const target = await findUser(request);
      const { rows: [row] } = await pool.query<{ verified: boolean }>(
        "SELECT email_verified_at IS NOT NULL AS verified FROM app_users WHERE id = $1",
        [target.id],
      );
      if (row.verified) invalid("O e-mail desta conta já está confirmado.");
      await sendVerification(target.id);
      await audit("reenviar_verificacao", request, target);
    },

    /** Registro de ações, do mais novo para o mais antigo, 50 por vez (before = id para continuar). */
    async auditLog(request: Request) {
      const before = Number.parseInt(String(request.query.before ?? ""), 10);
      const { rows } = await pool.query(`
        SELECT id::text, action, target_user_id AS "targetUserId", target_email AS "targetEmail", details, ip,
               created_at AS "createdAt"
        FROM admin_audit a WHERE ($1::bigint IS NULL OR a.id < $1) ORDER BY a.id DESC LIMIT 50
      `, [Number.isFinite(before) && before > 0 ? before : null]);
      return { entries: rows, next: rows.length === 50 ? rows.at(-1)!.id : null };
    },
  };
}
