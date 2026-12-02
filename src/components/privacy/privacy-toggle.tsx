"use client";

import { Eye, EyeOff } from "lucide-react";
import { usePrivacy } from "@/components/privacy/privacy-provider";
import { cn } from "@/lib/utils";

/** Botão de ocultar valores. tone="dark" é para o azul-marinho do menu e do cabeçalho. */
export function PrivacyToggle({ className, showLabel = false, tone = "light" }: {
  className?: string;
  showLabel?: boolean;
  tone?: "light" | "dark";
}) {
  const { hidden, toggle } = usePrivacy();
  const Icon = hidden ? EyeOff : Eye;
  const label = hidden ? "Mostrar valores" : "Ocultar valores";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={hidden}
      aria-label={showLabel ? undefined : label}
      title={label}
      className={cn(
        "flex items-center gap-3 rounded-xl text-sm font-medium transition-colors",
        tone === "dark"
          ? "text-navy-200 hover:bg-navy-800 hover:text-white"
          : "text-slate-600 hover:bg-brand-50 hover:text-brand-900",
        className,
      )}
    >
      <Icon className="h-5 w-5 shrink-0" aria-hidden />
      {showLabel ? label : null}
    </button>
  );
}
