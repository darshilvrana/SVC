import { requireRole } from "@/lib/auth/session";
import { getSql, toIsoStringSafe } from "@/lib/db";
import { AdminAuditView } from "@/components/admin/AdminAuditView";

export default async function AdminAuditPage() {
  await requireRole("ADMIN");
  const sql = getSql();
  const rows = await sql<
    {
      id: string;
      action: string;
      entity_type: string;
      entity_id: string | null;
      actor_name: string | null;
      created_at: Date | string;
    }[]
  >`
    SELECT al.id, al.action, al.entity_type, al.entity_id,
           u.full_name AS actor_name, al.created_at
    FROM audit_logs al
    LEFT JOIN users u ON u.id = al.actor_user_id
    ORDER BY al.created_at DESC
    LIMIT 100
  `;
  return (
    <AdminAuditView
      items={rows.map((r) => ({ ...r, created_at: toIsoStringSafe(r.created_at) }))}
    />
  );
}
