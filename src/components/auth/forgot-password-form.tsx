"use client";

import Link from "next/link";
import { MailCheck } from "lucide-react";
import { forgotPasswordAction } from "@/actions/email";
import { FormError } from "@/components/ui/form-parts";
import { fieldClass, labelClass, primaryButtonClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import { cn } from "@/lib/utils";

const boxClass = "space-y-4 rounded-2xl border border-brand-100/80 bg-white/95 p-6 shadow-sm backdrop-blur";

/** Pedido do link de redefinição. A mensagem de sucesso é a mesma exista ou não a conta. */
export function ForgotPasswordForm() {
  const [state, onSubmit, pending] = useFormAction(forgotPasswordAction);

  if (state && "ok" in state) {
    return (
      <div className={cn(boxClass, "text-center")} role="status">
        <MailCheck className="mx-auto h-10 w-10 text-brand-600" aria-hidden />
        <p className="text-sm text-slate-700">
          Se o e-mail estiver cadastrado, enviamos um link para redefinir a senha. Ele vale por 30 minutos.
        </p>
        <p className="text-xs text-slate-500">Não chegou? Confira a caixa de spam ou lixo eletrônico.</p>
        <Link href="/auth/login" className="text-sm font-medium text-brand-700 hover:underline">Voltar ao login</Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className={boxClass}>
      <div className="space-y-1">
        <label htmlFor="forgot-email" className={labelClass}>E-mail da conta</label>
        <input id="forgot-email" name="email" type="email" autoComplete="email" required className={fieldClass} />
      </div>
      <FormError state={state} />
      <button type="submit" disabled={pending} className={cn(primaryButtonClass, "w-full")}>
        {pending ? "Enviando…" : "Enviar link"}
      </button>
      <p className="text-center text-xs text-slate-600">
        Lembrou?{" "}
        <Link href="/auth/login" className="font-medium text-brand-700 hover:underline">Entrar</Link>
      </p>
    </form>
  );
}
