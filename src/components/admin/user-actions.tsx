"use client";

import {
  blockUserAction, resendUserVerificationAction, revokeUserSessionsAction, unblockUserAction,
} from "@/actions/admin";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { FormError } from "@/components/ui/form-parts";
import { fieldClass, labelClass, secondaryButtonClass } from "@/components/ui/styles";
import { useFormAction } from "@/components/ui/use-form-action";
import { cn } from "@/lib/utils";
import type { AdminUser } from "@/types/admin";

function BlockForm({ id }: { id: string }) {
  const [state, onSubmit, pending] = useFormAction(blockUserAction);
  return (
    <form
      onSubmit={(event) => {
        if (window.confirm("Bloquear esta conta? A pessoa sai de todos os aparelhos e não consegue entrar até ser desbloqueada.")) {
          onSubmit(event);
        } else {
          event.preventDefault();
        }
      }}
      className="space-y-2"
    >
      <input type="hidden" name="id" value={id} />
      <label htmlFor="block-reason" className={labelClass}>Motivo do bloqueio</label>
      <input id="block-reason" name="reason" required maxLength={200} placeholder="Ex.: atividade suspeita" className={fieldClass} />
      <FormError state={state} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
      >
        {pending ? "Bloqueando…" : "Bloquear conta"}
      </button>
    </form>
  );
}

function ResendButton({ id }: { id: string }) {
  const [state, onSubmit, pending] = useFormAction(resendUserVerificationAction);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <button type="submit" disabled={pending || Boolean(state && "ok" in state)} className={secondaryButtonClass}>
        {pending ? "Enviando…" : "Reenviar confirmação de e-mail"}
      </button>
      {state && "ok" in state ? <span className="text-sm text-brand-700" role="status">Enviado.</span> : null}
      <FormError state={state} />
    </form>
  );
}

/** Ações do administrador numa conta. Todas ficam no registro. */
export function UserActions({ user }: { user: AdminUser }) {
  return (
    <div className="space-y-5">
      {user.blockedAt ? (
        <div className="space-y-2">
          <p className="text-sm text-rose-800">Esta conta está bloqueada: a pessoa não consegue entrar.</p>
          <ConfirmButton
            id={user.id}
            action={unblockUserAction}
            confirmMessage="Desbloquear esta conta?"
            className={cn("border border-brand-200 text-brand-800 hover:bg-brand-50")}
          >
            Desbloquear conta
          </ConfirmButton>
        </div>
      ) : (
        <BlockForm id={user.id} />
      )}
      <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4">
        {user.sessions ? (
          <ConfirmButton
            id={user.id}
            action={revokeUserSessionsAction}
            confirmMessage="Encerrar todas as sessões desta conta? A pessoa precisará entrar de novo."
            className="border border-rose-200"
          >
            Encerrar sessões ({user.sessions})
          </ConfirmButton>
        ) : null}
        {user.emailVerified ? null : <ResendButton id={user.id} />}
      </div>
    </div>
  );
}
