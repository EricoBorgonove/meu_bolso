import { AdminShell } from "@/components/admin/admin-shell";
import { getAdminData } from "@/lib/admin";

/** Telas do painel: só com sessão de administrador; sem ela, volta para o login. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await getAdminData("/v1/admin/session");
  return <AdminShell>{children}</AdminShell>;
}
