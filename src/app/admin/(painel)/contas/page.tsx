import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { UserBadges } from "@/components/admin/user-badges";
import { PageHeader } from "@/components/ui/page-header";
import { cardClass, fieldClass, filterClass, secondaryButtonClass } from "@/components/ui/styles";
import { getAdminData } from "@/lib/admin";
import { formatDate, formatDateTime } from "@/lib/admin-format";
import { cn } from "@/lib/utils";
import { type AdminStatus, type AdminUserPage, adminStatusLabels } from "@/types/admin";

export const metadata: Metadata = { title: "Contas" };

export default async function AdminContasPage({ searchParams }: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const name of ["q", "status", "page"] as const) {
    const value = params[name];
    if (typeof value === "string" && value) query.set(name, value);
  }
  const data = await getAdminData<AdminUserPage>(`/v1/admin/users?${query}`);
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const pageLink = (page: number) => {
    const next = new URLSearchParams(query);
    next.set("page", String(page));
    return `/admin/contas?${next}`;
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Contas" description={`${data.total} ${data.total === 1 ? "conta encontrada" : "contas encontradas"}.`} />

      <form className="flex flex-col gap-2 sm:flex-row" role="search">
        <label htmlFor="admin-q" className="sr-only">Buscar por nome ou e-mail</label>
        <input id="admin-q" name="q" defaultValue={data.q} placeholder="Nome ou e-mail" className={cn(fieldClass, "sm:max-w-sm")} />
        <label htmlFor="admin-status" className="sr-only">Situação</label>
        <select id="admin-status" name="status" defaultValue={data.status} className={filterClass}>
          {(Object.keys(adminStatusLabels) as AdminStatus[]).map((status) => (
            <option key={status} value={status}>{adminStatusLabels[status]}</option>
          ))}
        </select>
        <button type="submit" className={cn(secondaryButtonClass, "gap-2")}>
          <Search className="h-4 w-4" aria-hidden />
          Buscar
        </button>
      </form>

      {data.users.length ? (
        <ul className="space-y-2">
          {data.users.map((user) => (
            <li key={user.id}>
              <Link
                href={`/admin/contas/${user.id}`}
                className={cn(cardClass, "block p-4 transition hover:border-brand-300 hover:shadow")}
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-semibold text-navy-950">{user.name}</p>
                    <p className="break-all text-sm text-slate-600">{user.email}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {user.city}/{user.state} · criada em {formatDate(user.createdAt)} · último acesso{" "}
                      {formatDateTime(user.lastSeenAt)}
                    </p>
                  </div>
                  <UserBadges user={user} />
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  {user.counts.accounts} contas · {user.counts.cards} cartões · {user.counts.transactions} lançamentos ·{" "}
                  {user.counts.investmentAccounts} contas de investimento
                </p>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={cn(cardClass, "p-6 text-center text-sm text-slate-500")}>Nenhuma conta encontrada.</p>
      )}

      {pages > 1 ? (
        <nav aria-label="Páginas" className="flex items-center justify-between text-sm">
          {data.page > 1 ? (
            <Link href={pageLink(data.page - 1)} className={cn(secondaryButtonClass, "gap-1")}>
              <ChevronLeft className="h-4 w-4" aria-hidden /> Anterior
            </Link>
          ) : <span />}
          <span className="text-slate-600">Página {data.page} de {pages}</span>
          {data.page < pages ? (
            <Link href={pageLink(data.page + 1)} className={cn(secondaryButtonClass, "gap-1")}>
              Próxima <ChevronRight className="h-4 w-4" aria-hidden />
            </Link>
          ) : <span />}
        </nav>
      ) : null}
    </div>
  );
}
