import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { getSql, toIsoStringSafe } from "@/lib/db";
import { markNotificationReadSchema } from "@/lib/validation-5c";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const sql = getSql();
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
    WHERE recipient_user_id = ${auth.user.id}
    ORDER BY created_at DESC
    LIMIT 100
  `;

  const unreadCount = rows.filter((r) => !r.is_read).length;
  return NextResponse.json({
    unreadCount,
    items: rows.map((r) => ({ ...r, created_at: toIsoStringSafe(r.created_at) })),
  });
}

export async function PATCH(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = markNotificationReadSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "validationError" }, { status: 400 });

  const sql = getSql();
  if (parsed.data.markAll) {
    await sql`
      UPDATE notifications
      SET is_read = TRUE, read_at = NOW()
      WHERE recipient_user_id = ${auth.user.id} AND is_read = FALSE
    `;
  } else if (parsed.data.id) {
    await sql`
      UPDATE notifications
      SET is_read = TRUE, read_at = NOW()
      WHERE id = ${parsed.data.id} AND recipient_user_id = ${auth.user.id}
    `;
  }

  return NextResponse.json({ ok: true });
}
