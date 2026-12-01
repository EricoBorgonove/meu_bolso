"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  CreditCard,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  PiggyBank,
  Tags,
  Wallet,
  X,
} from "lucide-react";
import { logoutAction } from "@/app/auth/actions";
import { PrivacyToggle } from "@/components/privacy/privacy-toggle";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/dashboard", label: "Painel", icon: LayoutDashboard },
  { href: "/transacoes", label: "Transações", icon: Wallet },
  { href: "/contas", label: "Contas", icon: Landmark },
  { href: "/categorias", label: "Categorias", icon: Tags },
  { href: "/orcamentos", label: "Orçamentos", icon: PiggyBank },
  { href: "/cartoes", label: "Cartões", icon: CreditCard },
] as const;

interface SidebarNavProps {
  userEmail: string;
}

export function SidebarNav({ userEmail }: SidebarNavProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const linkClass = (href: string) =>
    cn(
      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
      pathname === href || pathname.startsWith(`${href}/`)
        ? "bg-emerald-600 text-white shadow-sm"
        : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-900",
    );

  const aside = (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-emerald-100/80 bg-white/95 shadow-sm backdrop-blur-md lg:static lg:z-0 lg:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
      )}
    >
      <div className="flex h-16 items-center gap-2 border-b border-emerald-50 px-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-lg font-bold text-white shadow-sm">
          MB
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-emerald-950">Meu Bolso</p>
          <p className="truncate text-xs text-slate-500">Controle financeiro</p>
        </div>
        <button
          type="button"
          className="rounded-lg p-2 text-slate-500 hover:bg-emerald-50 lg:hidden"
          onClick={() => setOpen(false)}
          aria-label="Fechar menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {navItems.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={linkClass(href)}
            onClick={() => setOpen(false)}
          >
            <Icon className="h-5 w-5 shrink-0 opacity-90" aria-hidden />
            {label}
          </Link>
        ))}
      </nav>

      <div className="border-t border-emerald-50 p-3">
        <p className="mb-2 truncate px-1 text-xs text-slate-500" title={userEmail}>
          {userEmail}
        </p>
        <PrivacyToggle showLabel className="mb-1 w-full px-3 py-2.5" />
        <form action={logoutAction}>
          <button
            type="submit"
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-red-700"
          >
            <LogOut className="h-5 w-5 shrink-0" aria-hidden />
            Sair
          </button>
        </form>
      </div>
    </aside>
  );

  return (
    <>
      <div
        className={cn(
          "fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-sm transition-opacity lg:hidden",
          open ? "opacity-100 pointer-events-auto" : "pointer-events-none opacity-0",
        )}
        aria-hidden={!open}
        onClick={() => setOpen(false)}
      />
      {aside}
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-emerald-100/80 bg-emerald-50/90 px-4 backdrop-blur lg:hidden">
        <button
          type="button"
          className="rounded-lg p-2 text-emerald-900 hover:bg-white/80"
          onClick={() => setOpen(true)}
          aria-label="Abrir menu"
        >
          <Menu className="h-6 w-6" />
        </button>
        <span className="text-sm font-semibold text-emerald-950">Meu Bolso</span>
        <PrivacyToggle className="ml-auto p-2 text-emerald-900 hover:bg-white/80" />
      </header>
    </>
  );
}
