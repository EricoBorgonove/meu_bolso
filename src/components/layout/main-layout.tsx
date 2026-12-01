import { cookies } from "next/headers";
import { getPrivateData } from "@/lib/api";
import { hideValuesCookie } from "@/lib/privacy";
import { PrivacyProvider } from "@/components/privacy/privacy-provider";
import { SidebarNav } from "@/components/layout/sidebar-nav";

export async function MainLayout({ children }: { children: React.ReactNode }) {
  const session = await getPrivateData<{ email: string }>("/v1/auth/session");
  const hideValues = (await cookies()).get(hideValuesCookie)?.value === "1";

  return (
    <PrivacyProvider
      initialHidden={hideValues}
      className="flex min-h-screen bg-gradient-to-b from-emerald-50/80 via-white to-slate-50 text-slate-900"
    >
      <SidebarNav userEmail={session.email} />
      <main className="flex min-h-0 min-w-0 flex-1 flex-col lg:min-h-screen">
        <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </div>
      </main>
    </PrivacyProvider>
  );
}
