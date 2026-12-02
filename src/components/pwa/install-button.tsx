"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share, SquarePlus, X } from "lucide-react";

/** Evento do Chrome/Edge que permite abrir a janela de instalação na hora certa. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const standaloneQuery = "(display-mode: standalone)";

/** Se o app já está aberto instalado (fora do navegador). */
function useStandalone() {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(standaloneQuery);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia(standaloneQuery).matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true,
    () => true,
  );
}

/** iPhone ou iPad no Safari: lá não existe janela de instalação, só "Adicionar à Tela de Início". */
function useIos() {
  return useSyncExternalStore(
    () => () => {},
    () => /iPhone|iPad|iPod/.test(navigator.userAgent)
      || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1),
    () => false,
  );
}

/**
 * Botão "Instalar app" do menu. Some quando o app já está instalado. No Chrome e no Edge, abre a
 * janela de instalação; no iPhone, mostra como adicionar à tela de início.
 */
export function InstallButton({ onDone }: { onDone?: () => void }) {
  const standalone = useStandalone();
  const ios = useIos();
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);

  useEffect(() => {
    const capture = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPromptEvent);
    };
    const installed = () => setPrompt(null);
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);

  if (standalone || (!prompt && !ios)) return null;

  async function install() {
    if (prompt) {
      await prompt.prompt();
      await prompt.userChoice;
      setPrompt(null);
      onDone?.();
    } else {
      dialog?.showModal();
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={install}
        className="mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-navy-100 transition-colors hover:bg-navy-800 hover:text-white"
      >
        <Download className="h-5 w-5 shrink-0 text-amber-500" aria-hidden />
        Instalar app
      </button>
      <dialog
        ref={setDialog}
        aria-labelledby="install-title"
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-brand-100 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/40"
      >
        <div className="flex items-center justify-between border-b border-brand-50 px-5 py-4">
          <h2 id="install-title" className="text-lg font-semibold text-navy-950">Instalar no iPhone</h2>
          <button
            type="button"
            onClick={() => dialog?.close()}
            aria-label="Fechar"
            className="rounded-lg p-2 text-slate-500 hover:bg-brand-50"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <ol className="space-y-4 px-5 py-5 text-sm text-slate-700">
          {[
            { icon: Share, text: <>No Safari, toque em <strong>Compartilhar</strong>, na barra de baixo.</> },
            { icon: SquarePlus, text: <>Role e toque em <strong>Adicionar à Tela de Início</strong>.</> },
            { icon: Download, text: <>Toque em <strong>Adicionar</strong>. O Meu Bolso aparece com os outros apps.</> },
          ].map(({ icon: Icon, text }, index) => (
            <li key={index} className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-800">
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <span className="pt-1.5">{text}</span>
            </li>
          ))}
        </ol>
      </dialog>
    </>
  );
}
