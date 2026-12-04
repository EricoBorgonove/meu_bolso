import type { Pool } from "pg";

/** Limites por janela de tempo. Falhas de login antes do último login certo não contam. */
export const limits = {
  /** Senha errada no mesmo e-mail: protege uma conta específica. */
  loginPerEmail: { max: 8, minutes: 15 },
  /** Senha errada a partir do mesmo IP, em qualquer e-mail: protege contra varreduras. */
  loginPerIp: { max: 30, minutes: 15 },
  /** Cadastros (aceitos ou com e-mail repetido) a partir do mesmo IP. */
  registerPerIp: { max: 5, minutes: 60 },
  /** Pedidos de e-mail (verificação ou recuperação de senha) para o mesmo endereço. */
  mailPerEmail: { max: 5, minutes: 60 },
  /** Pedidos de e-mail a partir do mesmo IP, para qualquer endereço. */
  mailPerIp: { max: 20, minutes: 60 },
  /** Usos de links recebidos por e-mail (válidos ou não) a partir do mesmo IP. */
  linkPerIp: { max: 10, minutes: 15 },
};

export type AttemptKind = "login" | "register" | "mail" | "link";

/** Tipos em que toda tentativa conta, com ou sem sucesso. */
type CountedKind = "mail" | "link";

const countedLimits: Record<CountedKind, { perEmail: { max: number; minutes: number } | null; perIp: { max: number; minutes: number } }> = {
  mail: { perEmail: limits.mailPerEmail, perIp: limits.mailPerIp },
  link: { perEmail: null, perIp: limits.linkPerIp },
};

export function createThrottle(pool: Pool) {
  return {
    /**
     * Segundos até a próxima tentativa ser aceita, ou 0 se pode tentar agora. O bloqueio dura até
     * a tentativa mais antiga da janela sair dela.
     */
    async wait(kind: AttemptKind, email: string, ip: string): Promise<number> {
      const { rows: [row] } = await pool.query<{ wait: number }>(`
        WITH last_success AS (
          SELECT COALESCE(max(created_at), '-infinity') AS at FROM auth_attempts
          WHERE kind = 'login' AND email = $2 AND succeeded
        ), by_email AS (
          SELECT created_at FROM auth_attempts, last_success
          WHERE $1 = 'login' AND kind = 'login' AND email = $2 AND NOT succeeded
            AND created_at > greatest(last_success.at, now() - make_interval(mins => $5))
          ORDER BY created_at DESC LIMIT $4
        ), by_ip AS (
          SELECT created_at FROM auth_attempts
          WHERE kind = $1 AND ip = $3 AND ($1 = 'register' OR NOT succeeded)
            AND created_at > now() - make_interval(mins => $7)
          ORDER BY created_at DESC LIMIT $6
        )
        SELECT ceil(greatest(
          CASE WHEN (SELECT count(*) FROM by_email) >= $4
            THEN extract(epoch FROM (SELECT min(created_at) FROM by_email) + make_interval(mins => $5) - now())
            ELSE 0 END,
          CASE WHEN (SELECT count(*) FROM by_ip) >= $6
            THEN extract(epoch FROM (SELECT min(created_at) FROM by_ip) + make_interval(mins => $7) - now())
            ELSE 0 END
        ))::int AS wait
      `, [
        kind, email, ip,
        limits.loginPerEmail.max, limits.loginPerEmail.minutes,
        kind === "login" ? limits.loginPerIp.max : limits.registerPerIp.max,
        kind === "login" ? limits.loginPerIp.minutes : limits.registerPerIp.minutes,
      ]);
      return Math.max(0, row.wait);
    },

    /**
     * Como wait, para os tipos em que toda tentativa conta. O pedido conta igual exista ou não a
     * conta, para o bloqueio não revelar quais e-mails estão cadastrados.
     */
    async countedWait(kind: CountedKind, email: string, ip: string): Promise<number> {
      const { perEmail, perIp } = countedLimits[kind];
      const { rows: [row] } = await pool.query<{ wait: number }>(`
        WITH by_email AS (
          SELECT created_at FROM auth_attempts
          WHERE $4::int > 0 AND kind = $1 AND email = $2 AND created_at > now() - make_interval(mins => $5)
          ORDER BY created_at DESC LIMIT $4
        ), by_ip AS (
          SELECT created_at FROM auth_attempts
          WHERE kind = $1 AND ip = $3 AND created_at > now() - make_interval(mins => $7)
          ORDER BY created_at DESC LIMIT $6
        )
        SELECT ceil(greatest(
          CASE WHEN $4::int > 0 AND (SELECT count(*) FROM by_email) >= $4
            THEN extract(epoch FROM (SELECT min(created_at) FROM by_email) + make_interval(mins => $5) - now())
            ELSE 0 END,
          CASE WHEN (SELECT count(*) FROM by_ip) >= $6
            THEN extract(epoch FROM (SELECT min(created_at) FROM by_ip) + make_interval(mins => $7) - now())
            ELSE 0 END
        ))::int AS wait
      `, [kind, email, ip, perEmail?.max ?? 0, perEmail?.minutes ?? 0, perIp.max, perIp.minutes]);
      return Math.max(0, row.wait);
    },

    async record(kind: AttemptKind, email: string, ip: string, succeeded: boolean) {
      await pool.query(
        "INSERT INTO auth_attempts (kind, email, ip, succeeded) VALUES ($1, $2, $3, $4)",
        [kind, email, ip, succeeded],
      );
      await pool.query("DELETE FROM auth_attempts WHERE created_at < now() - interval '1 day'");
    },
  };
}

/** Mensagem para quem foi bloqueado, em minutos arredondados para cima. */
export function waitMessage(seconds: number) {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `Muitas tentativas. Tente de novo em ${minutes} ${minutes === 1 ? "minuto" : "minutos"}.`;
}
