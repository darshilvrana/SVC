import { requireRole } from "@/lib/auth/session";
import { getSql } from "@/lib/db";
import { AdminProfileView } from "@/components/admin/AdminProfileView";

export default async function AdminProfilePage() {
  const user = await requireRole("ADMIN");
  const sql = getSql();

  const [sessionCountRows, adminCountRows] = await Promise.all([
    sql<{ count: number }[]>`
      SELECT COUNT(*)::int AS count
      FROM sessions
      WHERE user_id = ${user.id} AND expires_at > NOW()
    `,
    user.role === "OWNER"
      ? sql<{ count: number }[]>`
          SELECT COUNT(*)::int AS count
          FROM users
          WHERE role = 'ADMIN'
        `
      : Promise.resolve([{ count: 0 }]),
  ]);

  return (
    <AdminProfileView
      user={{
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        status: user.status,
        phone: user.phone,
        email: user.email,
        lastLoginAt: user.lastLoginAt ?? null,
      }}
      activeSessionsCount={sessionCountRows[0]?.count ?? 1}
      managedAdminCount={user.role === "OWNER" ? (adminCountRows[0]?.count ?? 0) : null}
    />
  );
}
