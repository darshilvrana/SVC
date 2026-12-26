import { requireRole } from "@/lib/auth/session";
import { getSql } from "@/lib/db";
import { getRecentAuditLogs } from "@/lib/db/queries";
import { AdminSettingsView } from "@/components/admin/AdminSettingsView";

export default async function AdminSettingsPage() {
  const user = await requireRole("ADMIN");
  const sql = getSql();

  const [recentLogs, sessionCountRows, adminRows] = await Promise.all([
    getRecentAuditLogs(20),
    sql<{ count: number }[]>`
      SELECT COUNT(*)::int AS count
      FROM sessions
      WHERE user_id = ${user.id} AND expires_at > NOW()
    `,
    user.role === "OWNER"
      ? sql<
          {
            id: string;
            username: string;
            full_name: string;
            status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
            phone: string | null;
            email: string | null;
            last_login_at: Date | string | null;
          }[]
        >`
          SELECT id, username, full_name, status, phone, email, last_login_at
          FROM users
          WHERE role = 'ADMIN'
          ORDER BY LOWER(username) ASC
        `
      : Promise.resolve([]),
  ]);

  const activeSessionsCount = sessionCountRows[0]?.count ?? 1;
  const managedAdmins = adminRows.map((a) => ({
    id: a.id,
    username: a.username,
    fullName: a.full_name,
    status: a.status,
    phone: a.phone,
    email: a.email,
    lastLoginAt: a.last_login_at
      ? a.last_login_at instanceof Date
        ? a.last_login_at.toISOString()
        : String(a.last_login_at)
      : null,
  }));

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
      managedAdmins={managedAdmins}
      recentLogs={recentLogs}
    />
  );
}
