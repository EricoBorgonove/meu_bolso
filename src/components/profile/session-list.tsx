import { Laptop, Smartphone } from "lucide-react";
import { revokeOtherSessionsAction, revokeSessionAction } from "@/actions/profile";
import { ConfirmButton } from "@/components/ui/confirm-button";
import type { SessionInfo } from "@/types/finance";

/** "Chrome no macOS", a partir do user agent. */
export function describeDevice(agent: string | null) {
  if (!agent) return { label: "Aparelho desconhecido", mobile: false };
  const browser = [
    [/Edg\//, "Edge"], [/OPR\//, "Opera"], [/SamsungBrowser/, "Samsung Internet"],
    [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"],
  ].find(([pattern]) => (pattern as RegExp).test(agent))?.[1] as string | undefined;
  const system = [
    [/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android"], [/Windows/, "Windows"],
    [/Mac OS X|Macintosh/, "macOS"], [/CrOS/, "ChromeOS"], [/Linux/, "Linux"],
  ].find(([pattern]) => (pattern as RegExp).test(agent))?.[1] as string | undefined;
  const label = browser && system ? `${browser} no ${system}` : browser ?? system ?? "Navegador desconhecido";
  return { label, mobile: /iPhone|Android|Mobile/.test(agent) };
}

function lastSeen({ idleMinutes: minutes, lastSeenAt }: SessionInfo) {
  if (minutes < 5) return "ativo agora";
  if (minutes < 60) return `ativo há ${minutes} min`;
  if (minutes < 24 * 60) return `ativo há ${Math.floor(minutes / 60)} h`;
  return `ativo em ${new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(new Date(lastSeenAt))}`;
}

export function SessionList({ sessions }: { sessions: SessionInfo[] }) {
  const others = sessions.filter(({ current }) => !current).length;

  return (
    <div className="space-y-3">
      <ul className="divide-y divide-emerald-50 rounded-xl border border-emerald-100">
        {sessions.map((session) => {
          const device = describeDevice(session.userAgent);
          const Icon = device.mobile ? Smartphone : Laptop;
          return (
            <li key={session.id} className="flex items-center gap-3 px-3 py-3">
              <Icon className="h-5 w-5 shrink-0 text-slate-500" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-800">
                  {device.label}
                  {session.current ? (
                    <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
                      Este aparelho
                    </span>
                  ) : null}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {[session.ip, session.current ? "ativo agora" : lastSeen(session)].filter(Boolean).join(" · ")}
                </p>
              </div>
              {session.current ? null : (
                <ConfirmButton
                  id={session.id}
                  action={revokeSessionAction}
                  confirmMessage={`Encerrar a sessão em ${device.label}? Esse aparelho precisará entrar de novo.`}
                >
                  Encerrar
                </ConfirmButton>
              )}
            </li>
          );
        })}
      </ul>
      {others > 0 ? (
        <ConfirmButton
          action={revokeOtherSessionsAction}
          confirmMessage="Encerrar a sessão em todos os outros aparelhos?"
          className="border border-rose-200"
        >
          Sair de todos os outros aparelhos
        </ConfirmButton>
      ) : (
        <p className="text-sm text-slate-500">Nenhum outro aparelho conectado.</p>
      )}
    </div>
  );
}
