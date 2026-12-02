import type { ReactNode } from "react";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";

/** Moldura das telas de autenticação: logo com slogan, subtítulo e conteúdo centralizado. */
export function AuthPage({ subtitle, children }: { subtitle: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-brand-50 via-white to-slate-50 px-4 py-12">
      <div className="mb-8 text-center">
        <Link href="/" aria-label="Meu Bolso — início" className="inline-flex">
          <Logo size="lg" tagline />
        </Link>
        <p className="mt-6 text-sm text-slate-600">{subtitle}</p>
      </div>
      <div className="w-full max-w-md space-y-3">{children}</div>
    </div>
  );
}
