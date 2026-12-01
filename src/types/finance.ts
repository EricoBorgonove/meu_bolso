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
}

export interface BudgetsData {
  monthKey: string;
  budgets: { id: string; name: string; limit: string; spent: string }[];
}
