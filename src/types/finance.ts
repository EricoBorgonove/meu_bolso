export interface DashboardData {
  monthKey: string;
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
  accountId: string;
  accountName: string;
  categoryId: string | null;
  categoryName: string | null;
  categoryColor: string | null;
}

export interface TransactionsMonth {
  monthKey: string;
  income: string;
  expense: string;
  balance: string;
  transactions: Transaction[];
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
