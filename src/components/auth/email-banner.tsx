import { MailWarning } from "lucide-react";
import { ResendVerification } from "@/components/auth/resend-verification";

/** Aviso fixo no topo das telas logadas enquanto o e-mail não for confirmado. */
export function EmailBanner({ email }: { email: string }) {
  return (
    <div role="status" className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-amber-950 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2 text-sm">
          <MailWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
          <span>
            <strong>Confirme seu e-mail.</strong> Enviamos um link para <span className="break-all">{email}</span>.
            Abra o e-mail e toque no link para confirmar que o endereço é seu.
          </span>
        </p>
        <ResendVerification className="shrink-0" />
      </div>
    </div>
  );
}
