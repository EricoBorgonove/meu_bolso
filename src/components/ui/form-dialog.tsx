"use client";

import { Fragment, useState, type ReactNode } from "react";
import { Pencil, Plus, X, type LucideIcon } from "lucide-react";
import { primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";

interface FormDialogProps {
  title: string;
  /** Texto do botão de criação; sem ele, o gatilho é um ícone de edição. */
  createLabel?: string;
  editLabel?: string;
  /** Ícone do botão de criação. */
  icon?: LucideIcon;
  /** secondary: botão de criação mais discreto, para ações dentro de listas. */
  variant?: "primary" | "secondary";
  /** O formulário é montado de novo a cada abertura, com valores iniciais limpos. */
  children: (close: () => void) => ReactNode;
}

export function FormDialog({
  title, createLabel, editLabel, icon: Icon = Plus, variant = "primary", children,
}: FormDialogProps) {
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);
  const [openCount, setOpenCount] = useState(0);
  const close = () => dialog?.close();

  function open() {
    setOpenCount((count) => count + 1);
    dialog?.showModal();
  }

  return (
    <>
      {createLabel ? (
        <button
          type="button"
          onClick={open}
          className={variant === "primary" ? primaryButtonClass : `${secondaryButtonClass} gap-1.5`}
        >
          <Icon className="h-4 w-4" aria-hidden />
          {createLabel}
        </button>
      ) : (
        <button
          type="button"
          onClick={open}
          aria-label={editLabel ?? title}
          className="rounded-lg p-2 text-slate-500 hover:bg-brand-50 hover:text-brand-800"
        >
          <Pencil className="h-4 w-4" aria-hidden />
        </button>
      )}
      <dialog
        ref={setDialog}
        aria-label={title}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto overscroll-contain rounded-2xl border border-brand-100 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/40"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-brand-50 bg-white px-5 py-4">
          <h2 className="text-lg font-semibold text-navy-950">{title}</h2>
          <button
            type="button"
            onClick={close}
            aria-label="Fechar"
            className="rounded-lg p-2 text-slate-500 hover:bg-brand-50"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        {openCount > 0 ? <Fragment key={openCount}>{children(close)}</Fragment> : null}
      </dialog>
    </>
  );
}
