import type { ReactNode } from "react";
import Link from "next/link";

/** Moldura das telas de autenticação: marca, subtítulo e conteúdo centralizado. */
export function AuthPage({ subtitle, children }: { subtitle: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-brand-50 via-white to-slate-50 px-4 py-12">
      <div className="mb-8 text-center">
        <Link href="/" className="inline-flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-lg font-bold text-white shadow-sm">
            MB
          </span>
          <span className="text-lg font-semibold text-navy-950">Meu Bolso</span>
        </Link>
        <p className="mt-2 text-sm text-slate-600">{subtitle}</p>
      </div>
      <div className="w-full max-w-md space-y-3">{children}</div>
    </div>
  );
}
