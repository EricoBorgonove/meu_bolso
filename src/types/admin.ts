/** Conta vista pelo painel: dados cadastrais e de uso, sem valores financeiros. */
export interface AdminUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  secondaryEmail: string | null;
  secondaryEmailVerified: boolean;
  phone: string;
  city: string;
  state: string;
  /** CPF com o meio escondido. */
  cpf: string;
  age: number;
  createdAt: string;
  lastSeenAt: string | null;
  blockedAt: string | null;
  google: boolean;
  hasPassword: boolean;
  sessions: number;
  counts: { accounts: number; cards: number; transactions: number; recurrences: number; investmentAccounts: number };
}

export interface AdminAuditEntry {
  id: string;
  action: string;
  targetUserId?: string | null;
  targetEmail?: string | null;
  details: string | null;
  ip: string | null;
  createdAt: string;
}

export interface AdminUserDetail extends AdminUser {
  termsAcceptedAt: string;
  sessionList: { userAgent: string | null; ip: string | null; createdAt: string; lastSeenAt: string }[];
  history: AdminAuditEntry[];
  failedLogins24h: number;
}

export interface AdminOverview {
  total: number;
  active1: number;
  active7: number;
  active30: number;
  new30: number;
  verified: number;
  google: number;
  withSecondary: number;
  blocked: number;
  openSessions: number;
  failedLogins24h: number;
  signups: { month: string; count: number }[];
  states: { state: string; count: number }[];
}

export type AdminStatus = "all" | "active" | "inactive" | "unverified" | "blocked";

export interface AdminUserPage {
  users: AdminUser[];
  total: number;
  page: number;
  pageSize: number;
  status: AdminStatus;
  q: string;
}

export const adminStatusLabels: Record<AdminStatus, string> = {
  all: "Todas",
  active: "Ativas (30 dias)",
  inactive: "Sem uso há 30 dias",
  unverified: "E-mail não confirmado",
  blocked: "Bloqueadas",
};

export const auditActionLabels: Record<string, string> = {
  login: "Entrou no painel",
  logout: "Saiu do painel",
  login_senha_errada: "Senha errada no login",
  login_codigo_errado: "Código errado no login",
  login_site: "Entrada no painel, pelo painel do site",
  ver_conta: "Abriu a conta",
  bloquear: "Bloqueou a conta",
  desbloquear: "Desbloqueou a conta",
  encerrar_sessoes: "Encerrou as sessões",
  reenviar_verificacao: "Reenviou a confirmação de e-mail",
};
