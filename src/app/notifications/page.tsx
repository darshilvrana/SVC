import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getSql, toIsoStringSafe } from "@/lib/db";
import { isAdvancedNotificationsReady } from "@/lib/db/notifications";
import { PortalShell } from "@/components/layout/PortalShell";
import { NotificationCenterView } from "@/components/shared/NotificationCenterView";

export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=%2Fnotifications");
  if (user.mustChangePassword) redirect("/change-password");

  const sql = getSql();
  const schemaReady = await isAdvancedNotificationsReady(sql);

  let items: {
    id: string;
    category: string;
    priority: string;
    title: string;
    body: string;
    link_path: string | null;
    is_read: boolean;
    read_at: string | null;
    related_student_user_id: string | null;
    related_student_name: string | null;
    delivery_status: string;
    archived_at: string | null;
    created_at: string;
  }[] = [];
  let unreadCount = 0;
  let totalCount = 0;
  let children: { id: string; fullName: string; studentCode: string }[] = [];

  try {
    if (user.role === "PARENT") {
      const childRows = await sql<{ id: string; full_name: string; student_code: string }[]>`
        SELECT u.id, u.full_name, sp.student_code
        FROM parent_student_links l
        JOIN users u ON u.id = l.student_user_id
        JOIN student_profiles sp ON sp.user_id = u.id
        WHERE l.parent_user_id = ${user.id} AND l.is_verified = TRUE
        ORDER BY u.full_name ASC
      `;
      children = childRows.map((c) => ({
        id: c.id,
        fullName: c.full_name,
        studentCode: c.student_code,
      }));
    }

    if (schemaReady) {
      const [rows, unreadRows, totalRows] = await Promise.all([
        sql<
          {
            id: string;
            category: string;
            priority: string;
            title: string;
            body: string;
            link_path: string | null;
            is_read: boolean;
            read_at: Date | string | null;
            related_student_user_id: string | null;
            related_student_name: string | null;
            delivery_status: string;
            archived_at: Date | string | null;
            created_at: Date | string;
          }[]
        >`
          SELECT
            n.id, n.category, n.priority, n.title, n.body, n.link_path,
            n.is_read, n.read_at, n.related_student_user_id,
            su.full_name AS related_student_name,
            n.delivery_status, n.archived_at, n.created_at
          FROM notifications n
          LEFT JOIN users su ON su.id = n.related_student_user_id
          WHERE n.recipient_user_id = ${user.id} AND n.archived_at IS NULL
          ORDER BY n.created_at DESC
          LIMIT 25
        `,
        sql<{ count: number }[]>`
          SELECT COUNT(*)::int AS count
          FROM notifications
          WHERE recipient_user_id = ${user.id}
            AND is_read = FALSE
            AND archived_at IS NULL
        `,
        sql<{ count: number }[]>`
          SELECT COUNT(*)::int AS count
          FROM notifications
          WHERE recipient_user_id = ${user.id}
            AND archived_at IS NULL
        `,
      ]);
      items = rows.map((r) => ({
        ...r,
        read_at: r.read_at ? toIsoStringSafe(r.read_at) : null,
        archived_at: r.archived_at ? toIsoStringSafe(r.archived_at) : null,
        created_at: toIsoStringSafe(r.created_at),
      }));
      unreadCount = unreadRows[0]?.count ?? 0;
      totalCount = totalRows[0]?.count ?? items.length;
    } else {
      const rows = await sql<
        {
          id: string;
          category: string;
          title: string;
          body: string;
          link_path: string | null;
          is_read: boolean;
          created_at: Date | string;
        }[]
      >`
        SELECT id, category, title, body, link_path, is_read, created_at
        FROM notifications
        WHERE recipient_user_id = ${user.id}
        ORDER BY created_at DESC
        LIMIT 25
      `;
      items = rows.map((r) => ({
        ...r,
        priority: "NORMAL",
        read_at: null,
        related_student_user_id: null,
        related_student_name: null,
        delivery_status: "DELIVERED",
        archived_at: null,
        created_at: toIsoStringSafe(r.created_at),
      }));
      unreadCount = items.filter((r) => !r.is_read).length;
    }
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
      <NotificationCenterView
        userRole={user.role}
        initialItems={items}
        initialUnreadCount={unreadCount}
        initialTotalPages={Math.max(1, Math.ceil(totalCount / 25))}
        initialChildren={children}
        initialSchemaReady={schemaReady}
      />
    </PortalShell>
  );
}
