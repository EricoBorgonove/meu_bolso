import { CreditCard, HandCoins, Landmark, LayoutDashboard, PiggyBank, Repeat, Tags, TrendingUp, Wallet } from "lucide-react";

export const navItems = [
  { href: "/dashboard", label: "Painel", icon: LayoutDashboard },
  { href: "/transacoes", label: "Transações", icon: Wallet },
  { href: "/recorrentes", label: "Recorrentes", icon: Repeat },
  { href: "/contas", label: "Contas", icon: Landmark },
  { href: "/categorias", label: "Categorias", icon: Tags },
  { href: "/orcamentos", label: "Orçamentos", icon: PiggyBank },
  { href: "/cartoes", label: "Cartões", icon: CreditCard },
  { href: "/investimentos", label: "Investimentos", icon: TrendingUp },
  { href: "/dividas", label: "Dívidas", icon: HandCoins },
] as const;
