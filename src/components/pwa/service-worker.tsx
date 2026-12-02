"use client";

import { useEffect } from "react";

/** Registra o service worker (public/sw.js), que mostra a página "Sem conexão" quando falta rede. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Sem service worker, o app funciona igual; só não mostra a página offline.
    });
  }, []);
  return null;
}
