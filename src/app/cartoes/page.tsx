import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Cartões",
};

/**
 * Placeholder orientado a evolução do schema: cartões de crédito, faturas e alertas de vencimento
 * exigem novas tabelas no Supabase (ex.: credit_cards, card_invoices). A UI principal já consome
 * dados reais em transações/orçamentos.
 */
export default function CartoesPage() {
  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold text-emerald-950">Cartões de crédito</h1>
        <p className="text-slate-600">
          Esta seção será ligada a tabelas dedicadas no Supabase (faturas, limites, vencimentos).
          Nenhum dado mockado é exibido aqui.
        </p>
      </header>
      <div className="rounded-2xl border border-dashed border-emerald-200 bg-white/80 p-6 text-sm text-slate-600">
        <p className="font-medium text-emerald-900">Sugestão de próximo passo</p>
        <ul className="mt-2 list-inside list-disc space-y-1">
          <li>Criar tabelas `credit_cards` e `credit_card_transactions` com RLS por `user_id`.</li>
          <li>Exibir fatura aberta somando transações vinculadas ao cartão no período.</li>
          <li>Alertas de vencimento via campo `due_date` e notificações (e-mail/push) depois.</li>
        </ul>
      </div>
    </div>
  );
}
