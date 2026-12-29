import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { getSql } from "@/lib/db";
import { isAdvancedNotificationsReady } from "@/lib/db/notifications";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const sql = getSql();
  try {
    const advancedReady = await isAdvancedNotificationsReady(sql);
    const rows = advancedReady
      ? await sql<{ count: number }[]>`
          SELECT COUNT(*)::int AS count
          FROM notifications
          WHERE recipient_user_id = ${auth.user.id}
            AND is_read = FALSE
            AND archived_at IS NULL
        `
      : await sql<{ count: number }[]>`
          SELECT COUNT(*)::int AS count
          FROM notifications
          WHERE recipient_user_id = ${auth.user.id}
            AND is_read = FALSE
        `;
    return NextResponse.json(
      { unreadCount: rows[0]?.count ?? 0 },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json({ unreadCount: 0 });
  }
}
