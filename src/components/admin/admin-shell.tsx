"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, ScrollText, ShieldCheck, Users, LayoutDashboard } from "lucide-react";
import { adminLogoutAction } from "@/actions/admin";
import { LogoMark } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

const items = [
  { href: "/admin", label: "Visão geral", icon: LayoutDashboard },
  { href: "/admin/contas", label: "Contas", icon: Users },
  { href: "/admin/registro", label: "Registro", icon: ScrollText },
];

/** Estrutura do painel de administração: cabeçalho azul-marinho com o menu e o botão de sair. */
export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 bg-navy-950 text-navy-100 shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
          <LogoMark className="h-8 w-8 shrink-0" />
          <span className="font-semibold text-white">Meu Bolso</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
            Administração
          </span>
          <form action={adminLogoutAction} className="ml-auto">
            <button
              type="submit"
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-navy-200 hover:bg-rose-500/15 hover:text-rose-200"
            >
              <LogOut className="h-4 w-4" aria-hidden />
              Sair
            </button>
          </form>
        </div>
        <nav aria-label="Painel" className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 pb-2 sm:px-4">
          {items.map(({ href, label, icon: Icon }) => {
            const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active ? "bg-brand-100 text-brand-900" : "text-navy-100 hover:bg-navy-800 hover:text-white",
                )}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
