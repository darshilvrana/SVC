import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { buildCsv } from "@/lib/csv";
import { getSql, toIsoStringSafe } from "@/lib/db";
import { isAdvancedNotificationsReady } from "@/lib/db/notifications";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const sql = getSql();
  const ready = await isAdvancedNotificationsReady(sql);
  if (!ready) {
    return NextResponse.json({ error: "migrationPending" }, { status: 503 });
  }

  const campRows = await sql<{ title: string }[]>`
    SELECT title FROM notification_campaigns WHERE id = ${id} LIMIT 1
  `;
  if (!campRows[0]) return NextResponse.json({ error: "notFound" }, { status: 404 });

  const rows = await sql<
    {
      recipient_name: string;
      recipient_role: string;
      related_student_name: string | null;
      delivery_status: string;
      is_read: boolean;
      read_at: Date | string | null;
      created_at: Date | string;
    }[]
  >`
    SELECT
      ru.full_name AS recipient_name,
      ru.role AS recipient_role,
      su.full_name AS related_student_name,
      n.delivery_status,
      n.is_read,
      n.read_at,
      n.created_at
    FROM notifications n
    JOIN users ru ON ru.id = n.recipient_user_id
    LEFT JOIN users su ON su.id = n.related_student_user_id
    WHERE n.campaign_id = ${id}
    ORDER BY ru.full_name ASC
  `;

  const csv = buildCsv(
    ["Recipient Name", "Role", "Related Student", "Delivery Status", "Read", "Read At", "Sent At"],
    rows.map((r) => [
      r.recipient_name,
      r.recipient_role,
      r.related_student_name || "",
      r.delivery_status,
      r.is_read ? "YES" : "NO",
      r.read_at ? toIsoStringSafe(r.read_at) : "",
      toIsoStringSafe(r.created_at),
    ])
  );

  const safeSlug = id.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 12);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="svc-notification-report-${safeSlug}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
