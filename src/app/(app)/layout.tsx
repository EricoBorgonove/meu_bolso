import { cookies } from "next/headers";
import { AppShell } from "@/components/layout/app-shell";
import { PrivacyProvider } from "@/components/privacy/privacy-provider";
import { getPrivateData } from "@/lib/api";
import { hideValuesCookie } from "@/lib/privacy";

/** Layout único das telas logadas: menu, cabeçalho do celular e modo de ocultar valores. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [session, cookieStore] = await Promise.all([
    getPrivateData<{ email: string }>("/v1/auth/session"),
    cookies(),
  ]);

  return (
    <PrivacyProvider initialHidden={cookieStore.get(hideValuesCookie)?.value === "1"}>
      <AppShell userEmail={session.email}>{children}</AppShell>
    </PrivacyProvider>
  );
}
