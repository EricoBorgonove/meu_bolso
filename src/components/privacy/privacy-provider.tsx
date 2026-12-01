"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { hideValuesCookie } from "@/lib/privacy";

const PrivacyContext = createContext({ hidden: false, toggle: () => {} });

/**
 * Estado do modo "ocultar valores". O AppShell marca o contêiner das telas com
 * data-hide-values; o CSS global troca cada <Money> por uma máscara e os gráficos leem o contexto.
 */
export function usePrivacy() {
  return useContext(PrivacyContext);
}

export function PrivacyProvider({ initialHidden, children }: { initialHidden: boolean; children: ReactNode }) {
  const [hidden, setHidden] = useState(initialHidden);

  function toggle() {
    const next = !hidden;
    setHidden(next);
    document.cookie = next
      ? `${hideValuesCookie}=1; path=/; max-age=31536000; samesite=lax`
      : `${hideValuesCookie}=; path=/; max-age=0; samesite=lax`;
  }

  return <PrivacyContext.Provider value={{ hidden, toggle }}>{children}</PrivacyContext.Provider>;
}
