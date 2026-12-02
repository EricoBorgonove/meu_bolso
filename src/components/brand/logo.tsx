import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Símbolo do Meu Bolso: o bolso verde com a nota de dinheiro. Redesenhado em SVG a partir da logo
 * original, com as cores da marca. O mesmo desenho está em src/app/icon.svg e nos ícones do app.
 */
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  const titleId = useId();
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role={title ? "img" : undefined}
      aria-labelledby={title ? titleId : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title ? <title id={titleId}>{title}</title> : null}
      <g transform="rotate(-13 31 17)">
        <rect x="17" y="3" width="28" height="27" rx="3.5" fill="#01570C" />
        <rect x="20.5" y="6.5" width="21" height="20" rx="2" fill="#DAF9B9" />
        <path
          d="M34.4 11.6c-.9-1.1-2.3-1.6-3.6-1.6-2 0-3.6 1.1-3.6 2.8 0 1.8 1.6 2.4 3.6 2.9 2.1.5 3.7 1.2 3.7 3 0 1.8-1.7 2.9-3.8 2.9-1.5 0-2.9-.6-3.8-1.7M30.9 8.2v15.5"
          fill="none"
          stroke="#01570C"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
      </g>
      <path
        d="M7 24.5c0-2.6 1.8-4.2 4.2-3.8 6.8 1.3 13.8 1.9 20.8 1.9s14-.6 20.8-1.9c2.4-.4 4.2 1.2 4.2 3.8v14.3C57 49 46.5 57.5 32 59.5 17.5 57.5 7 49 7 38.8z"
        fill="#01570C"
      />
      <path d="M10.5 23.6c7 1.4 14.2 2 21.5 2s14.5-.6 21.5-2" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M12.5 29.2c6.4 1 12.9 1.5 19.5 1.5s13.1-.5 19.5-1.5v9.4C51.5 46 43.5 52.6 32 54.3 20.5 52.6 12.5 46 12.5 38.6z"
        fill="none"
        stroke="#fff"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeDasharray="3.2 2.6"
      />
    </svg>
  );
}

/**
 * Logo completa: símbolo e nome ("Meu" em azul-marinho e "Bolso" em verde; num fundo escuro,
 * "Meu" fica branco e "Bolso" verde-claro). O nome é texto, não imagem, para ficar nítido.
 */
export function Logo({ size = "md", tone = "light", tagline = false, className }: {
  size?: "sm" | "md" | "lg";
  /** light: sobre fundo claro; dark: sobre o azul-marinho do menu. */
  tone?: "light" | "dark";
  tagline?: boolean;
  className?: string;
}) {
  const dark = tone === "dark";
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "flex shrink-0 items-center justify-center",
          dark && "rounded-xl bg-white p-1 shadow-sm",
        )}
      >
        <LogoMark className={cn(size === "sm" ? "h-8 w-8" : size === "md" ? "h-10 w-10" : "h-16 w-16", dark && "h-8 w-8")} />
      </span>
      <span className="min-w-0 text-left leading-none">
        <span
          className={cn(
            "block font-extrabold tracking-tight",
            size === "sm" ? "text-lg" : size === "md" ? "text-xl" : "text-4xl",
          )}
        >
          <span className={dark ? "text-white" : "text-navy-950"}>Meu</span>{" "}
          <span className={dark ? "text-brand-100" : "text-brand-600"}>Bolso</span>
        </span>
        {tagline ? (
          <span className={cn(
            "mt-1.5 flex items-center gap-2 text-sm font-semibold italic",
            dark ? "text-navy-200" : "text-graphite",
          )}>
            <span className="h-0.5 w-5 rounded-full bg-amber-500" aria-hidden />
            Seu bolso sob controle
            <span className="h-0.5 w-5 rounded-full bg-amber-500" aria-hidden />
          </span>
        ) : null}
      </span>
    </span>
  );
}
