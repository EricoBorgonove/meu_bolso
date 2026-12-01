import type { ReactNode } from "react";
import { Money } from "@/components/ui/money";
import { cardClass } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

const tones = {
  neutral: "text-emerald-950",
  income: "text-emerald-700",
  expense: "text-rose-700",
};

/**
 * Valor de destaque. No celular é uma linha compacta (rótulo à esquerda, valor à direita);
 * a partir de sm vira um cartão com ícone e dica.
 * tone "auto" pinta de vermelho quando o valor é negativo.
 */
export function StatCard({ title, value, hint, icon, tone = "auto" }: {
  title: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  tone?: keyof typeof tones | "auto";
}) {
  const color = tone === "auto" ? (Number(value) < 0 ? tones.expense : tones.neutral) : tones[tone];

  return (
    <article className={cn(cardClass, "flex items-center justify-between gap-3 px-4 py-3 sm:block sm:p-5")}>
      <div className="flex min-w-0 items-center justify-between gap-2">
        <p className="truncate text-sm font-medium text-slate-600">{title}</p>
        {icon ? <span className="hidden shrink-0 sm:block">{icon}</span> : null}
      </div>
      <p className={cn("shrink-0 text-base font-semibold tabular-nums sm:mt-3 sm:text-2xl", color)}>
        <Money value={value} />
      </p>
      {hint ? <p className="mt-1 hidden text-xs text-slate-500 sm:block">{hint}</p> : null}
    </article>
  );
}
