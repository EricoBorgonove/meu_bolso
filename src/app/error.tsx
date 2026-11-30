"use client";

import Link from "next/link";

export default function AppError({ retry }: { retry: () => void }) {
  return (
    <section className="mx-auto max-w-lg space-y-4 px-6 py-20" role="alert">
      <h1 className="text-2xl font-bold text-emerald-950">Serviço indisponível</h1>
      <p className="text-slate-600">Não foi possível carregar esta página. Tente novamente em instantes.</p>
      <div className="flex flex-wrap gap-4">
        <button type="button" onClick={retry} className="rounded-lg bg-emerald-700 px-4 py-2 text-white">
          Tentar novamente
        </button>
        <Link href="/auth/login" className="rounded-lg px-4 py-2 text-emerald-800">
          Ir para o login
        </Link>
      </div>
    </section>
  );
}
