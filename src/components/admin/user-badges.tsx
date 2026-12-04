import { Badge } from "@/components/admin/stat";
import type { AdminUser } from "@/types/admin";

/** Situação da conta em selos: bloqueada, e-mail confirmado, Google. */
export function UserBadges({ user }: { user: AdminUser }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {user.blockedAt ? <Badge tone="danger">Bloqueada</Badge> : null}
      <Badge tone={user.emailVerified ? "ok" : "warn"}>{user.emailVerified ? "E-mail confirmado" : "E-mail não confirmado"}</Badge>
      {user.google ? <Badge tone="neutral">Google</Badge> : null}
      {user.sessions ? <Badge tone="neutral">{user.sessions} {user.sessions === 1 ? "aparelho" : "aparelhos"}</Badge> : null}
    </span>
  );
}
