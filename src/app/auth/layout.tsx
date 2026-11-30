import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiRequest, sessionCookieName } from "@/lib/api";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if ((await cookies()).has(sessionCookieName)) {
    const session = await apiRequest("/v1/auth/session").catch(() => null);
    if (session?.ok) redirect("/dashboard");
  }
  return children;
}
