"use client";

import { Eye, EyeOff } from "lucide-react";
import { usePrivacy } from "@/components/privacy/privacy-provider";
import { cn } from "@/lib/utils";

export function PrivacyToggle({ className, showLabel = false }: { className?: string; showLabel?: boolean }) {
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
        "flex items-center gap-3 rounded-xl text-sm font-medium text-slate-600 transition-colors hover:bg-emerald-50 hover:text-emerald-900",
        className,
      )}
    >
      <Icon className="h-5 w-5 shrink-0" aria-hidden />
      {showLabel ? label : null}
    </button>
  );
}
