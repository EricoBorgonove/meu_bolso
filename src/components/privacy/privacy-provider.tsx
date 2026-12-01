"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { hideValuesCookie } from "@/lib/privacy";

const PrivacyContext = createContext({ hidden: false, toggle: () => {} });

export function usePrivacy() {
  return useContext(PrivacyContext);
}

interface PrivacyProviderProps {
  initialHidden: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Envolve as telas logadas. Com valores ocultos, marca o contêiner com data-hide-values;
 * o CSS global troca cada <Money> por uma máscara, e os gráficos leem o contexto.
 */
export function PrivacyProvider({ initialHidden, className, children }: PrivacyProviderProps) {
  const [hidden, setHidden] = useState(initialHidden);

  function toggle() {
    const next = !hidden;
    setHidden(next);
    document.cookie = next
      ? `${hideValuesCookie}=1; path=/; max-age=31536000; samesite=lax`
      : `${hideValuesCookie}=; path=/; max-age=0; samesite=lax`;
  }

  return (
    <PrivacyContext.Provider value={{ hidden, toggle }}>
      <div className={className} data-hide-values={hidden ? "" : undefined}>
        {children}
      </div>
    </PrivacyContext.Provider>
  );
}
