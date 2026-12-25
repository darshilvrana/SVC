import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getSql, toIsoStringSafe } from "@/lib/db";
import { PortalShell } from "@/components/layout/PortalShell";
import { NotificationsView } from "@/components/shared/NotificationsView";

export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=%2Fnotifications");

  const sql = getSql();
  let items: {
    id: string;
    category: string;
    title: string;
    body: string;
    is_read: boolean;
    created_at: string;
  }[] = [];
  try {
    const rows = await sql<
      {
        id: string;
        category: string;
        title: string;
        body: string;
        is_read: boolean;
        created_at: Date | string;
      }[]
    >`
      SELECT id, category, title, body, is_read, created_at
      FROM notifications
      WHERE recipient_user_id = ${user.id}
      ORDER BY created_at DESC
      LIMIT 100
    `;
    items = rows.map((r) => ({ ...r, created_at: toIsoStringSafe(r.created_at) }));
  } catch {
    items = [];
  }

  const portal =
    user.role === "OWNER" || user.role === "ADMIN"
      ? "admin"
      : user.role === "TEACHER"
      ? "teacher"
      : user.role === "PARENT"
      ? "parent"
      : "student";

  return (
    <PortalShell user={user} portal={portal}>
      <NotificationsView initialItems={items} />
    </PortalShell>
  );
}
