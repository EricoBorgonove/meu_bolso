export interface DashboardData {
  monthKey: string;
  /** Mês de hoje, para saber se o painel mostra outro mês. */
  currentMonthKey: string;
  balance: string;
  monthIncome: string;
  monthExpense: string;
  monthResult: string;
  monthlyBars: { key: string; income: string; expense: string }[];
  categoryExpenses: { name: string; color: string; value: string }[];
}

export interface Transaction {
  id: string;
  date: string;
  description: string | null;
  type: "income" | "expense";
  amount: string;
  /** Origem: uma conta ou um cartão de crédito (só despesas). */
  accountId: string | null;
  accountName: string | null;
  cardId: string | null;
  cardName: string | null;
  /** Fatura (mês do vencimento, AAAA-MM) de uma compra no cartão. */
  invoiceMonth: string | null;
  categoryId: string | null;
  /** Parcelas de uma compra parcelada; null quando à vista. */
  installmentGroup: string | null;
  installmentNumber: number | null;
  installmentCount: number | null;
  /** Recorrência que gerou o lançamento, se houver. */
  recurrenceId: string | null;
  /** Forma de pagamento: "pix" num lançamento em conta. */
  method: "pix" | null;
  categoryName: string | null;
  categoryColor: string | null;
}

export const frequencyLabels = {
  weekly: "Toda semana",
  monthly: "Todo mês",
  yearly: "Todo ano",
} as const;

export type Frequency = keyof typeof frequencyLabels;

export interface Recurrence {
  id: string;
  type: "income" | "expense";
  amount: string;
  description: string | null;
  frequency: Frequency;
  startDate: string;
  endDate: string | null;
  accountId: string | null;
  accountName: string | null;
  cardId: string | null;
  cardName: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryColor: string | null;
  /** Pix recorrente: favorecido e chave (opcional). */
  method: "pix" | null;
  pixRecipient: string | null;
  pixKey: string | null;
  /** Próxima data a ser lançada; null quando a recorrência terminou. */
  nextDate: string | null;
  transactionCount: number;
}

export interface TransactionsMonth {
  monthKey: string;
  income: string;
  expense: string;
  balance: string;
  transactions: Transaction[];
  /** Pagamentos de fatura no mês; não entram nos totais, pois as compras já contaram. */
  payments: CardPayment[];
  /** Transferências entre contas no mês; não são receita nem despesa. */
  transfers: Transfer[];
  /** Pagamentos de dívida no mês; saem da conta, mas não contam como despesa. */
  debtPayments: DebtPayment[];
}

/** Dívida: não entra no saldo total. "remaining" é o valor menos os pagamentos. */
export interface Debt {
  id: string;
  name: string;
  creditor: string | null;
  amount: string;
  startDate: string;
  paid: string;
  remaining: string;
  paymentCount: number;
  payments: DebtPayment[];
}

export interface DebtPayment {
  id: string;
  debtId: string;
  debtName: string;
  date: string;
  amount: string;
  /** Conta de onde saiu o dinheiro; null quando foi pago por fora. */
  accountId: string | null;
  accountName: string | null;
}

/** Dinheiro que sai de uma conta e entra em outra; o saldo total não muda. */
export interface Transfer {
  id: string;
  date: string;
  amount: string;
  description: string | null;
  fromAccountId: string;
  fromAccountName: string;
  toAccountId: string;
  toAccountName: string;
}

export interface CardPayment {
  id: string;
  date: string;
  amount: string;
  invoiceMonth: string;
  cardId: string;
  cardName: string;
  accountId: string;
  accountName: string;
}

export interface CreditCard {
  id: string;
  name: string;
  limit: string;
  closingDay: number;
  dueDay: number;
  /** Compras ainda não pagas, de todas as faturas. */
  used: string;
  available: string;
  currentInvoice: string;
  currentInvoiceTotal: string;
  transactionCount: number;
}

export const invoiceStatusLabels = {
  open: "Aberta",
  closed: "Fechada",
  paid: "Paga",
  overdue: "Vencida",
} as const;

export interface Invoice {
  card: CreditCard;
  monthKey: string;
  closingDate: string;
  dueDate: string;
  status: keyof typeof invoiceStatusLabels;
  total: string;
  paid: string;
  remaining: string;
  transactions: Transaction[];
  payments: CardPayment[];
}

export interface Category {
  id: string;
  name: string;
  type: "income" | "expense";
  color: string | null;
  transactionCount: number;
}

export const accountTypeLabels = {
  checking: "Conta corrente",
  savings: "Poupança",
  wallet: "Carteira",
  investment: "Investimentos",
  other: "Outra",
} as const;

export type AccountType = keyof typeof accountTypeLabels;

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  initialBalance: string;
  balance: string;
  /** Falso: o saldo da conta não soma no saldo total. */
  includeInTotal: boolean;
  transactionCount: number;
}

export type FormState = { error: string } | { ok: true } | null;

export interface Budget {
  id: string;
  categoryId: string;
  name: string;
  color: string | null;
  limit: string;
  spent: string;
}

export interface BudgetsData {
  monthKey: string;
  budgets: Budget[];
  /** Quantos orçamentos o mês anterior tem, para oferecer a cópia. */
  previousMonthCount: number;
}

export interface UserProfile {
  userId: string;
  email: string;
  name: string;
  /** Só os 11 dígitos. */
  cpf: string;
  birthDate: string;
  /** DDD + número, só dígitos. */
  phone: string;
  city: string;
  state: string;
  termsAcceptedAt: string;
  createdAt: string;
  /** Contas criadas pelo Google começam sem senha. */
  hasPassword: boolean;
  googleLinked: boolean;
  /** Falso até a pessoa abrir o link de confirmação enviado por e-mail. */
  emailVerified: boolean;
  /** E-mail secundário, usado só para recuperar a senha; pendente até ser confirmado. */
  secondaryEmail: string | null;
  secondaryEmailVerified: boolean;
  /** Novo e-mail aguardando a confirmação pelo link, se houver troca pendente. */
  pendingEmail: string | null;
}

/** Sessão aberta em algum aparelho. */
export interface SessionInfo {
  id: string;
  current: boolean;
  userAgent: string | null;
  ip: string | null;
  createdAt: string;
  lastSeenAt: string;
  /** Minutos desde o último acesso, calculados pela API. */
  idleMinutes: number;
}

export const assetKindLabels = {
  stock: "Ação",
  fii: "FII",
  etf: "ETF",
  bdr: "BDR",
  crypto: "Cripto",
  fixed_income: "Renda fixa",
  fund: "Fundo",
  pension: "Previdência",
  other: "Outro",
} as const;

export type AssetKind = keyof typeof assetKindLabels;

/** Ativos acompanhados por quantidade e cotação; os demais, pelo valor. */
export const quotedAssetKinds: AssetKind[] = ["stock", "fii", "etf", "bdr", "crypto"];

export const movementTypeLabels = {
  buy: "Aporte",
  sell: "Resgate",
  income: "Provento",
  gain: "Rendimento",
  loss: "Perda",
} as const;

export type MovementType = keyof typeof movementTypeLabels;

/** Totais de investimentos; resultado = valor + resgates + proventos − aportes. */
export interface InvestmentTotals {
  value: string;
  contributed: string;
  withdrawn: string;
  income: string;
  /** Aportes − resgates. */
  invested: string;
  result: string;
}

export interface InvestmentAccount {
  id: string;
  name: string;
  institution: string | null;
}

export interface InvestmentsSummary {
  totals: InvestmentTotals;
  accounts: (InvestmentAccount & { assetCount: number; totals: InvestmentTotals })[];
  allocation: { kind: AssetKind; value: string }[];
}

export interface InvestmentAsset {
  id: string;
  name: string;
  kind: AssetKind;
  quoted: boolean;
  /** Só em ativos com cotação. */
  quantity: string | null;
  price: string | null;
  priceDate: string | null;
  averagePrice: string | null;
  value: string;
  contributed: string;
  withdrawn: string;
  income: string;
  result: string;
  movementCount: number;
}

export interface InvestmentMovement {
  id: string;
  assetId: string;
  assetName: string;
  assetKind: AssetKind;
  type: MovementType;
  date: string;
  quantity: string | null;
  unitPrice: string | null;
  fees: string;
  amount: string;
  cashAccountId: string | null;
  cashAccountName: string | null;
  note: string | null;
}

export interface InvestmentDetail {
  account: InvestmentAccount;
  totals: InvestmentTotals;
  assets: InvestmentAsset[];
  movements: InvestmentMovement[];
}
