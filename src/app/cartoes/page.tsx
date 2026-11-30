import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Cartões",
};

export default function CartoesPage() {
  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold text-emerald-950">Cartões de crédito</h1>
        <p className="text-slate-600">
          Cartões, faturas e vencimentos serão adicionados em uma próxima etapa.
        </p>
      </header>
    </div>
  );
}
