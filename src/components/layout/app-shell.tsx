"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, UserRound, X } from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { navItems } from "@/components/layout/nav-items";
import { usePrivacy } from "@/components/privacy/privacy-provider";
import { PrivacyToggle } from "@/components/privacy/privacy-toggle";
import { Logo } from "@/components/brand/logo";
import { InstallButton } from "@/components/pwa/install-button";
import { cn } from "@/lib/utils";

/**
 * Estrutura das telas logadas. O menu e o cabeçalho do celular são azul-marinho; o item ativo fica
 * em verde-claro, porque o verde da marca quase some sobre o azul-marinho (contraste 2:1).
 * - Celular (< lg): cabeçalho fixo no topo e conteúdo em largura total. O menu é uma gaveta
 *   sobreposta, fora do fluxo da página; fechada, fica invisível e fora da navegação por teclado.
 * - Desktop (≥ lg): menu lateral fixo ao lado do conteúdo.
 */
export function AppShell({ user, notice, children }: {
  user: { email: string; name: string };
  /** Aviso fixo acima do conteúdo, como o de e-mail não confirmado. */
  notice?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { hidden } = usePrivacy();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", close);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div
      data-hide-values={hidden ? "" : undefined}
      className="min-h-dvh bg-gradient-to-b from-brand-50/80 via-white to-slate-50 text-slate-900 lg:flex"
    >
      <header className="sticky top-0 z-20 flex h-14 items-center gap-2 bg-navy-950 px-2 shadow-sm lg:hidden">
        <button
          type="button"
          className="rounded-lg p-2 text-white hover:bg-navy-800"
          onClick={() => setOpen(true)}
          aria-label="Abrir menu"
          aria-expanded={open}
          aria-controls="app-menu"
        >
          <Menu className="h-6 w-6" aria-hidden />
        </button>
        <Logo size="sm" tone="dark" />
        <PrivacyToggle tone="dark" className="ml-auto p-2" />
      </header>

      <div
        className={cn(
          "fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-sm transition-opacity lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        aria-hidden
        onClick={() => setOpen(false)}
      />

      <aside
        id="app-menu"
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] flex-col bg-navy-950 text-navy-100 shadow-xl transition-[transform,visibility] duration-200",
          "lg:visible lg:sticky lg:top-0 lg:z-auto lg:h-dvh lg:w-64 lg:max-w-none lg:shrink-0 lg:translate-x-0 lg:shadow-none",
          open ? "visible translate-x-0" : "invisible -translate-x-full",
        )}
      >
        <div className="flex h-16 items-center gap-2 border-b border-navy-800 px-4">
          <Logo size="sm" tone="dark" />
          <button
            type="button"
            className="ml-auto rounded-lg p-2 text-navy-300 hover:bg-navy-800 hover:text-white lg:hidden"
            onClick={() => setOpen(false)}
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <SidebarNav onNavigate={() => setOpen(false)} />
        <div className="border-t border-navy-800 p-3">
          <Link
            href="/perfil"
            onClick={() => setOpen(false)}
            aria-current={pathname === "/perfil" ? "page" : undefined}
            className={cn(
              "mb-1 flex items-center gap-3 rounded-xl px-3 py-2 transition-colors",
              pathname === "/perfil" ? "bg-brand-100 text-brand-900" : "text-navy-100 hover:bg-navy-800 hover:text-white",
            )}
          >
            <UserRound className="h-5 w-5 shrink-0" aria-hidden />
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{user.name}</span>
              <span
                className={cn("block truncate text-xs", pathname === "/perfil" ? "text-brand-800" : "text-navy-300")}
                title={user.email}
              >
                {user.email}
              </span>
            </span>
          </Link>
          <InstallButton onDone={() => setOpen(false)} />
          <PrivacyToggle showLabel tone="dark" className="mb-1 w-full px-3 py-2.5" />
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-navy-200 transition-colors hover:bg-rose-500/15 hover:text-rose-200"
            >
              <LogOut className="h-5 w-5 shrink-0" aria-hidden />
              Sair
            </button>
          </form>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        {notice}
        <div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">{children}</div>
      </main>
    </div>
  );
}

function SidebarNav({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Principal" className="flex-1 space-y-1 overflow-y-auto p-3">
      {navItems.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-brand-100 font-semibold text-brand-900 shadow-sm"
                : "text-navy-100 hover:bg-navy-800 hover:text-white",
            )}
          >
            <Icon className="h-5 w-5 shrink-0 opacity-90" aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
