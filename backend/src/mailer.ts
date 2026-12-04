import nodemailer from "nodemailer";

/**
 * Configuração do envio de e-mails, lida do ambiente. Sem SMTP_HOST, nenhum e-mail sai: o envio só
 * aparece no log (com o link, fora de produção, para testar localmente).
 */
export function mailConfig(env = process.env) {
  const host = env.SMTP_HOST?.trim();
  const appUrl = (env.APP_URL?.trim() || (host ? "" : "http://localhost:3000")).replace(/\/+$/, "");
  if (host && !/^https?:\/\/[^/]+$/.test(appUrl)) {
    throw new Error("Defina APP_URL (ex.: https://bolso.exemplo.com) para montar os links dos e-mails.");
  }
  return {
    appUrl,
    from: env.MAIL_FROM?.trim() || "Meu Bolso <nao-responda@localhost>",
    production: env.NODE_ENV === "production",
    smtp: host
      ? {
        host,
        port: Number(env.SMTP_PORT ?? 465),
        // 465 usa TLS implícito. Este servidor não aceita 587 com STARTTLS.
        secure: env.SMTP_SECURE !== "false",
        user: env.SMTP_USER?.trim() || null,
        pass: env.SMTP_PASS ?? "",
        // Temporário: o servidor de e-mail ainda usa certificado autoassinado. Quando ele tiver um
        // certificado válido, remova SMTP_TLS_REJECT_UNAUTHORIZED do ambiente para voltar a conferir.
        rejectUnauthorized: env.SMTP_TLS_REJECT_UNAUTHORIZED !== "false",
      }
      : null,
  };
}

type MailConfig = ReturnType<typeof mailConfig>;

interface Message {
  to: string;
  subject: string;
  /** Parágrafos do e-mail, em texto simples. */
  paragraphs: string[];
  action?: { label: string; url: string };
  /** Texto curto depois do botão. */
  footer: string;
  /** Nome do tipo de e-mail, para o log. */
  kind: string;
}

const escape = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** HTML simples, sem imagens nem recursos externos, com cores do Meu Bolso. */
function html({ subject, paragraphs, action, footer }: Message) {
  const blocks = paragraphs.map((text) => `<p style="margin:0 0 16px">${escape(text)}</p>`).join("");
  const button = action
    ? `<p style="margin:24px 0"><a href="${escape(action.url)}" style="display:inline-block;background:#01570C;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:10px">${escape(action.label)}</a></p>
<p style="margin:0 0 16px;font-size:13px;color:#475569">Se o botão não funcionar, copie e cole este endereço no navegador:<br><span style="word-break:break-all">${escape(action.url)}</span></p>`
    : "";
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>${escape(subject)}</title></head>
<body style="margin:0;padding:24px;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a;font-size:15px;line-height:1.5">
<div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #DAF9B9;border-radius:16px;padding:28px">
<p style="margin:0 0 20px;font-size:20px;font-weight:700;color:#0A1424">Meu Bolso</p>
${blocks}${button}
<p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #e2e8f0;font-size:13px;color:#64748b">${escape(footer)}</p>
</div></body></html>`;
}

function text({ paragraphs, action, footer }: Message) {
  return ["Meu Bolso", "", ...paragraphs.flatMap((p) => [p, ""]), ...(action ? [`${action.label}: ${action.url}`, ""] : []), footer]
    .join("\n");
}

export type Mailer = ReturnType<typeof createMailer>;

export function createMailer(config: MailConfig) {
  const transport = config.smtp
    ? nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
      tls: { rejectUnauthorized: config.smtp.rejectUnauthorized },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    })
    : null;

  const link = (path: string, token: string) => `${config.appUrl}${path}?token=${encodeURIComponent(token)}`;

  /**
   * Envia em segundo plano: quem chama não espera o servidor de e-mail, e a resposta da API leva o
   * mesmo tempo exista ou não a conta. Falhas vão para o log sem endereço, token nem link.
   */
  function send(message: Message) {
    if (!transport) {
      const detail = config.production ? "" : ` ${message.action?.url ?? ""}`;
      console.log(`E-mail não enviado (SMTP não configurado): ${message.kind}.${detail}`);
      return;
    }
    transport.sendMail({
      from: config.from,
      to: message.to,
      subject: message.subject,
      text: text(message),
      html: html(message),
    }).catch((error: { code?: string; name?: string }) => {
      console.error(`Falha ao enviar e-mail (${message.kind}):`, error.code ?? error.name);
    });
  }

  const greeting = (name: string) => `Olá, ${name.split(/\s+/)[0] || "tudo bem"}!`;

  return {
    sendVerificationEmail(to: string, name: string, token: string) {
      send({
        kind: "verificação de e-mail",
        to,
        subject: "Confirme seu e-mail no Meu Bolso",
        paragraphs: [
          greeting(name),
          "Para concluir o cadastro no Meu Bolso, confirme que este e-mail é seu.",
        ],
        action: { label: "Confirmar e-mail", url: link("/verificar-email", token) },
        footer: "O link vale por 24 horas. Se você não criou uma conta no Meu Bolso, ignore este e-mail.",
      });
    },

    sendPasswordResetEmail(to: string, name: string, token: string) {
      send({
        kind: "redefinição de senha",
        to,
        subject: "Redefina sua senha do Meu Bolso",
        paragraphs: [
          greeting(name),
          "Recebemos um pedido para redefinir a senha da sua conta no Meu Bolso.",
        ],
        action: { label: "Criar nova senha", url: link("/redefinir-senha", token) },
        footer: "O link vale por 30 minutos e só pode ser usado uma vez. Se você não pediu, ignore este e-mail: sua senha continua a mesma.",
      });
    },

    /** Link para o novo e-mail; a troca só vale depois que ele for aberto. */
    sendEmailChangeConfirmation(to: string, name: string, token: string) {
      send({
        kind: "confirmação de troca de e-mail",
        to,
        subject: "Confirme o novo e-mail da sua conta do Meu Bolso",
        paragraphs: [
          greeting(name),
          "Recebemos um pedido para usar este endereço como o e-mail da sua conta no Meu Bolso. A troca só vale depois que você confirmar.",
        ],
        action: { label: "Confirmar novo e-mail", url: link("/verificar-email", token) },
        footer: "O link vale por 1 hora. Se você não pediu, ignore este e-mail: nada muda.",
      });
    },

    /** Aviso ao endereço antigo depois da troca. */
    sendEmailChangedNotice(to: string, name: string, newEmail: string) {
      send({
        kind: "aviso de e-mail trocado",
        to,
        subject: "O e-mail da sua conta do Meu Bolso foi trocado",
        paragraphs: [
          greeting(name),
          `O e-mail da sua conta no Meu Bolso agora é ${newEmail}. Este endereço não recebe mais os avisos da conta.`,
          "Se não foi você, entre em contato com quem administra o Meu Bolso o quanto antes.",
        ],
        footer: "Você recebeu este aviso porque este era o e-mail da conta.",
      });
    },

    /** Link para confirmar o e-mail secundário, usado para recuperar a senha. */
    sendSecondaryVerification(to: string, name: string, token: string) {
      send({
        kind: "confirmação de e-mail secundário",
        to,
        subject: "Confirme seu e-mail secundário no Meu Bolso",
        paragraphs: [
          greeting(name),
          "Este endereço foi cadastrado como e-mail secundário de uma conta no Meu Bolso. Depois de confirmado, ele pode receber o link para redefinir a senha.",
        ],
        action: { label: "Confirmar e-mail secundário", url: link("/verificar-email", token) },
        footer: "O link vale por 24 horas. Se você não reconhece este pedido, ignore este e-mail.",
      });
    },

    /** Conta criada pelo Google e sem senha: não há senha para redefinir. */
    sendGoogleAccountNotice(to: string, name: string) {
      send({
        kind: "aviso de conta Google",
        to,
        subject: "Sua conta do Meu Bolso usa o login com Google",
        paragraphs: [
          greeting(name),
          "Recebemos um pedido para redefinir a senha da sua conta no Meu Bolso, mas ela não tem senha: você entra com o Google.",
          "Na tela de login, use o botão \"Entrar com Google\". Se quiser também entrar com e-mail e senha, crie uma senha em Meu perfil depois de entrar.",
        ],
        action: { label: "Ir para o login", url: `${config.appUrl}/auth/login` },
        footer: "Se você não pediu, ignore este e-mail.",
      });
    },
  };
}
