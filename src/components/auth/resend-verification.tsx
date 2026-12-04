"use client";

import { resendVerificationAction } from "@/actions/email";
import { useFormAction } from "@/components/ui/use-form-action";
import { cn } from "@/lib/utils";

/** Botão "Reenviar e-mail de verificação", com o resultado ao lado. */
export function ResendVerification({ className }: { className?: string }) {
  const [state, onSubmit, pending] = useFormAction(resendVerificationAction);
  const done = state && "ok" in state;

  return (
    <form onSubmit={onSubmit} className={cn("flex flex-wrap items-center gap-x-3 gap-y-1", className)}>
      <button
        type="submit"
        disabled={pending || Boolean(done)}
        className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm font-medium text-amber-900 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {pending ? "Enviando…" : "Reenviar e-mail de verificação"}
      </button>
      {done ? <span className="text-sm text-amber-900" role="status">Enviamos um novo link.</span> : null}
      {state && "error" in state ? <span className="text-sm text-red-700" role="alert">{state.error}</span> : null}
    </form>
  );
}
