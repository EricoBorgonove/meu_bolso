import { unlinkGoogleAction } from "@/actions/profile";
import { ConfirmButton } from "@/components/ui/confirm-button";
import type { UserProfile } from "@/types/finance";

/** Situação do login com Google na conta, com a opção de desligar quando há senha. */
export function GoogleSection({ user }: { user: UserProfile }) {
  if (!user.googleLinked) {
    return (
      <p className="text-sm text-slate-600">
        Não conectada. Para entrar também com o Google, saia e use <strong>Continuar com Google</strong> com uma
        conta Google do e-mail {user.email}; a senha será pedida uma vez.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-slate-700">
        <span className="mr-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">Conectada</span>
        Você entra com o Google.
        {user.hasPassword ? null : " Para desconectar, defina antes uma senha."}
      </p>
      {user.hasPassword ? (
        <ConfirmButton
          action={unlinkGoogleAction}
          confirmMessage="Desconectar o Google? Você passará a entrar só com e-mail e senha."
          className="border border-rose-200"
        >
          Desconectar
        </ConfirmButton>
      ) : null}
    </div>
  );
}
