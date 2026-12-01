import { CreditCard, Landmark, LayoutDashboard, PiggyBank, Tags, Wallet } from "lucide-react";

export const navItems = [
  { href: "/dashboard", label: "Painel", icon: LayoutDashboard },
  { href: "/transacoes", label: "Transações", icon: Wallet },
  { href: "/contas", label: "Contas", icon: Landmark },
  { href: "/categorias", label: "Categorias", icon: Tags },
  { href: "/orcamentos", label: "Orçamentos", icon: PiggyBank },
  { href: "/cartoes", label: "Cartões", icon: CreditCard },
] as const;
