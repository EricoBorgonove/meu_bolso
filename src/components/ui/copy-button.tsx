"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

/** Copia um texto (como uma chave Pix) para a área de transferência. */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? "Copiado" : label}
      title={copied ? "Copiado" : label}
      className="rounded-lg p-2 text-slate-500 hover:bg-emerald-50 hover:text-emerald-800"
    >
      {copied ? <Check className="h-4 w-4 text-emerald-700" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
    </button>
  );
}
