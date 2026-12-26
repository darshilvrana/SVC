import { requireRole } from "@/lib/auth/session";
import { getSql } from "@/lib/db";
import { getRecentAuditLogs } from "@/lib/db/queries";
import { AdminSettingsView } from "@/components/admin/AdminSettingsView";

export default async function AdminSettingsPage() {
  const user = await requireRole("ADMIN");
  const sql = getSql();

  const [recentLogs, sessionCountRows] = await Promise.all([
    getRecentAuditLogs(20),
    sql<{ count: number }[]>`
      SELECT COUNT(*)::int AS count
      FROM sessions
      WHERE user_id = ${user.id} AND expires_at > NOW()
    `,
  ]);

  const activeSessionsCount = sessionCountRows[0]?.count ?? 1;

  return (
    <AdminSettingsView
      user={{
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        phone: user.phone,
        email: user.email,
      }}
      activeSessionsCount={activeSessionsCount}
      recentLogs={recentLogs}
    />
  );
}
