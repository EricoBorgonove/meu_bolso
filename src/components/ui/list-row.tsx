import type { ReactNode } from "react";

/**
 * Linha de lista com indicador de cor, título, subtítulo, valor e ações.
 * No celular, o valor fica acima das ações para sobrar largura ao texto.
 */
export function ListRow({ color, title, subtitle, value, actions }: {
  color?: string | null;
  title: ReactNode;
  subtitle?: ReactNode;
  value?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      {color !== undefined ? (
        <span
          className="h-9 w-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: color ?? "#94a3b8" }}
          aria-hidden
        />
      ) : null}
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-slate-800">{title}</div>
        {subtitle ? <p className="truncate text-xs text-slate-500">{subtitle}</p> : null}
      </div>
      <div className="flex shrink-0 flex-col items-end sm:flex-row sm:items-center sm:gap-2">
        {value ? <div className="text-sm font-semibold tabular-nums">{value}</div> : null}
        {actions ? <div className="-mr-2 flex items-center">{actions}</div> : null}
      </div>
    </li>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="px-4 py-10 text-center text-sm text-slate-500">{children}</p>;
}
