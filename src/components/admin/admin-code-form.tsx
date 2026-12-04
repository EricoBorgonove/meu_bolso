"use client";

import { adminTotpAction } from "@/actions/admin";
import { FormError } from "@/components/ui/form-parts";
import { fieldClass, labelClass, primaryButtonClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import { cn } from "@/lib/utils";

/** Código de 6 dígitos do aplicativo autenticador. */
export function AdminCodeForm() {
  const [state, onSubmit, pending] = useFormAction(adminTotpAction);

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-brand-100/80 bg-white/95 p-6 shadow-sm">
      <div className="space-y-1">
        <label htmlFor="admin-code" className={labelClass}>Código do aplicativo autenticador</label>
        <input
          id="admin-code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          required
          autoFocus
          placeholder="000000"
          className={cn(fieldClass, "text-center text-2xl tracking-[0.4em] sm:text-2xl")}
        />
      </div>
      <FormError state={state} />
      <button type="submit" disabled={pending} className={cn(primaryButtonClass, "w-full")}>
        {pending ? "Conferindo…" : "Entrar no painel"}
      </button>
      <p className="text-xs text-slate-500">O código muda a cada 30 segundos e só pode ser usado uma vez.</p>
    </form>
  );
}
