"use client";

import { useEffect, useRef, useState } from "react";
import { adminSiteAction } from "@/actions/admin";

/** Troca o bilhete, que vem depois do "#" para não chegar aos logs do servidor, pela sessão. */
export function AdminSiteEntry() {
  const [error, setError] = useState("");
  const sent = useRef(false);

  useEffect(() => {
    // O bilhete vale uma vez, e em desenvolvimento o React monta a tela duas vezes.
    if (sent.current) return;
    sent.current = true;
    const ticket = window.location.hash.slice(1);
    window.history.replaceState(null, "", window.location.pathname);
    adminSiteAction(ticket).then((result) => setError(result?.error ?? ""));
  }, []);

  return (
    <p role={error ? "alert" : "status"} className="rounded-2xl border border-brand-100/80 bg-white/95 p-6 text-center text-sm text-slate-700 shadow-sm">
      {error || "Entrando no painel…"}
    </p>
  );
}
