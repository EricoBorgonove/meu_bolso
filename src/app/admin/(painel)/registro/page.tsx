import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { cardClass, secondaryButtonClass } from "@/components/ui/styles";
import { getAdminData } from "@/lib/admin";
import { formatDateTime } from "@/lib/admin-format";
import { type AdminAuditEntry, auditActionLabels } from "@/types/admin";

export const metadata: Metadata = { title: "Registro" };

/** Tudo o que aconteceu no painel, do mais novo para o mais antigo. O registro não pode ser apagado pela API. */
export default async function AdminRegistroPage({ searchParams }: { searchParams: Promise<{ antes?: string }> }) {
  const { antes } = await searchParams;
  const before = typeof antes === "string" && /^\d+$/.test(antes) ? `?before=${antes}` : "";
  const { entries, next } = await getAdminData<{ entries: AdminAuditEntry[]; next: string | null }>(`/v1/admin/audit${before}`);

  return (
    <div className="space-y-5">
      <PageHeader title="Registro" description="Entradas no painel, tentativas que falharam e ações nas contas." />
      <ul className={`${cardClass} divide-y divide-slate-100`}>
        {entries.map((entry) => (
          <li key={entry.id} className="flex flex-col gap-0.5 px-4 py-3 text-sm sm:flex-row sm:items-center sm:gap-4">
            <span className="shrink-0 tabular-nums text-slate-500 sm:w-32">{formatDateTime(entry.createdAt)}</span>
            <span className="min-w-0 flex-1">
              <span className="font-medium text-slate-800">{auditActionLabels[entry.action] ?? entry.action}</span>
              {entry.targetEmail ? (
                <>
                  {" · "}
                  {entry.targetUserId ? (
                    <Link href={`/admin/contas/${entry.targetUserId}`} className="break-all text-brand-700 hover:underline">{entry.targetEmail}</Link>
                  ) : <span className="break-all">{entry.targetEmail}</span>}
                </>
              ) : null}
              {entry.details ? <span className="text-slate-500"> — {entry.details}</span> : null}
            </span>
            <span className="shrink-0 text-xs text-slate-500">IP {entry.ip ?? "—"}</span>
          </li>
        ))}
        {entries.length ? null : <li className="px-4 py-6 text-center text-sm text-slate-500">Nada registrado ainda.</li>}
      </ul>
      {next ? <Link href={`/admin/registro?antes=${next}`} className={secondaryButtonClass}>Mais antigos</Link> : null}
    </div>
  );
}
