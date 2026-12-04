"use client";

import { useState, type ReactNode } from "react";
import {
  cancelEmailChangeAction, changeEmailAction, removeSecondaryEmailAction, setSecondaryEmailAction,
} from "@/actions/email";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { FormError } from "@/components/ui/form-parts";
import { fieldClass, labelClass, secondaryButtonClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import { cn } from "@/lib/utils";
import type { FormState, UserProfile } from "@/types/finance";

function Badge({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-xs font-medium",
        ok ? "bg-brand-100 text-brand-800" : "bg-amber-100 text-amber-900",
      )}
    >
      {children}
    </span>
  );
}

/** Formulário de e-mail novo + senha atual. Depois de enviar, limpa os campos e mostra o aviso. */
function EmailForm({ id, label, button, hasPassword, action, sent }: {
  id: string;
  label: string;
  button: string;
  hasPassword: boolean;
  action: (previous: FormState, formData: FormData) => Promise<FormState>;
  sent: (email: string) => ReactNode;
}) {
  const [version, setVersion] = useState(0);
  const [target, setTarget] = useState("");
  const [state, onSubmit, pending] = useFormAction(action, () => setVersion((value) => value + 1));

  return (
    <form
      key={version}
      onSubmit={(event) => {
        setTarget(String(new FormData(event.currentTarget).get("email") ?? ""));
        onSubmit(event);
      }}
      className="space-y-3"
    >
      <div className={cn("grid gap-3", hasPassword && "sm:grid-cols-2")}>
        <div className="space-y-1">
          <label htmlFor={`${id}-email`} className={labelClass}>{label}</label>
          <input id={`${id}-email`} name="email" type="email" autoComplete="email" required className={fieldClass} />
        </div>
        {hasPassword ? (
          <div className="space-y-1">
            <label htmlFor={`${id}-password`} className={labelClass}>Senha atual</label>
            <input
              id={`${id}-password`}
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className={fieldClass}
            />
          </div>
        ) : null}
      </div>
      <FormError state={state} />
      {state && "ok" in state ? <p className="text-sm text-brand-700" role="status">{sent(target)}</p> : null}
      <button type="submit" disabled={pending} className={secondaryButtonClass}>
        {pending ? "Enviando…" : button}
      </button>
    </form>
  );
}

/** E-mail principal (com troca confirmada por link) e e-mail secundário para recuperar a senha. */
export function EmailSection({ user }: { user: UserProfile }) {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-navy-950">E-mail principal</h3>
        <p className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
          <span className="break-all font-medium">{user.email}</span>
          <Badge ok={user.emailVerified}>{user.emailVerified ? "Confirmado" : "Não confirmado"}</Badge>
        </p>
        <p className="text-sm text-slate-600">É com ele que você entra e recebe os avisos da conta.</p>
        {user.pendingEmail ? (
          <div className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-amber-950">
              Aguardando a confirmação de <strong className="break-all">{user.pendingEmail}</strong>. Abra o link
              enviado a esse endereço para concluir a troca.
            </p>
            <ConfirmButton
              action={cancelEmailChangeAction}
              confirmMessage="Cancelar a troca de e-mail? O link enviado deixa de valer."
              className="shrink-0 border border-rose-200 bg-white"
            >
              Cancelar troca
            </ConfirmButton>
          </div>
        ) : null}
        <EmailForm
          id="change-email"
          label="Novo e-mail"
          button="Trocar e-mail"
          hasPassword={user.hasPassword}
          action={changeEmailAction}
          sent={(email) => <>Enviamos um link para {email}. O e-mail só muda depois que você abrir o link (vale por 1 hora).</>}
        />
      </div>

      <div className="space-y-3 border-t border-brand-50 pt-5">
        <h3 className="text-sm font-semibold text-navy-950">E-mail secundário</h3>
        <p className="text-sm text-slate-600">
          Opcional. Se você perder o acesso ao e-mail principal, use-o em <em>Esqueci minha senha</em> para receber o
          link de redefinição. Ele não serve para entrar.
        </p>
        {user.secondaryEmail ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
              <span className="break-all font-medium">{user.secondaryEmail}</span>
              <Badge ok={user.secondaryEmailVerified}>
                {user.secondaryEmailVerified ? "Confirmado" : "Aguardando confirmação"}
              </Badge>
            </p>
            <ConfirmButton
              action={removeSecondaryEmailAction}
              confirmMessage="Remover o e-mail secundário?"
              className="shrink-0 border border-rose-200"
            >
              Remover
            </ConfirmButton>
          </div>
        ) : null}
        {user.secondaryEmail && !user.secondaryEmailVerified ? (
          <p className="text-xs text-slate-500">Não chegou? Informe o mesmo endereço abaixo para receber um novo link.</p>
        ) : null}
        <EmailForm
          id="secondary-email"
          label="E-mail secundário"
          button={user.secondaryEmail ? "Trocar e-mail secundário" : "Adicionar e-mail secundário"}
          hasPassword={user.hasPassword}
          action={setSecondaryEmailAction}
          sent={(email) => <>Enviamos um link para {email}. Ele passa a valer depois de confirmado.</>}
        />
      </div>
    </div>
  );
}
