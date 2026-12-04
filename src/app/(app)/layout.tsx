import { cookies } from "next/headers";
import { EmailBanner } from "@/components/auth/email-banner";
import { AppShell } from "@/components/layout/app-shell";
import { PrivacyProvider } from "@/components/privacy/privacy-provider";
import { getPrivateData } from "@/lib/api";
import { hideValuesCookie } from "@/lib/privacy";
import type { UserProfile } from "@/types/finance";

/** Layout único das telas logadas: menu, cabeçalho do celular e modo de ocultar valores. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [user, cookieStore] = await Promise.all([
    getPrivateData<UserProfile>("/v1/auth/me"),
    cookies(),
  ]);

  return (
    <PrivacyProvider initialHidden={cookieStore.get(hideValuesCookie)?.value === "1"}>
      <AppShell user={user} notice={user.emailVerified ? null : <EmailBanner email={user.email} />}>{children}</AppShell>
    </PrivacyProvider>
  );
}
