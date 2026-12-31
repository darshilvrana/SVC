import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { getSql, toIsoStringSafe } from "@/lib/db";
import { isAdvancedNotificationsReady, markInAppDeliveryRead } from "@/lib/db/notifications";
import { notificationPatchSchema } from "@/lib/notifications";

export async function GET(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const unreadOnly = searchParams.get("unreadOnly") === "1";
  const category = (searchParams.get("category") ?? "").trim().toUpperCase();
  const priority = (searchParams.get("priority") ?? "").trim().toUpperCase();
  const childId = (searchParams.get("childId") ?? "").trim();
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const includeArchived = searchParams.get("includeArchived") === "1";
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const pageSize = Math.min(100, Math.max(5, Number.parseInt(searchParams.get("pageSize") ?? "30", 10) || 30));

  const sql = getSql();
  const advancedReady = await isAdvancedNotificationsReady(sql);

  // For multi-child parents, return verified linked children for safe filter chips
  let children: { id: string; fullName: string; studentCode: string }[] = [];
  if (auth.user.role === "PARENT") {
    const childRows = await sql<{ id: string; full_name: string; student_code: string }[]>`
      SELECT u.id, u.full_name, sp.student_code
      FROM parent_student_links l
      JOIN users u ON u.id = l.student_user_id
      JOIN student_profiles sp ON sp.user_id = u.id
      WHERE l.parent_user_id = ${auth.user.id} AND l.is_verified = TRUE
      ORDER BY u.full_name ASC
    `;
    children = childRows.map((c) => ({
      id: c.id,
      fullName: c.full_name,
      studentCode: c.student_code,
    }));

    // Verify requested childId filter belongs to this parent (prevent IDOR)
    if (childId && !children.some((c) => c.id === childId)) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  }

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
  let total = 0;
  let unreadCount = 0;

  try {
    if (advancedReady) {
      const [rows, countRows, unreadRows] = await Promise.all([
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
          WHERE n.recipient_user_id = ${auth.user.id}
            AND (${includeArchived} = TRUE OR n.archived_at IS NULL)
            AND (${unreadOnly} = FALSE OR n.is_read = FALSE)
            AND (${category} = '' OR n.category = ${category})
            AND (${priority} = '' OR n.priority = ${priority})
            AND (${childId} = '' OR n.related_student_user_id = ${childId})
            AND (${q} = '' OR LOWER(n.title) LIKE ${`%${q}%`} OR LOWER(n.body) LIKE ${`%${q}%`})
          ORDER BY n.created_at DESC
          LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}
        `,
        sql<{ count: number }[]>`
          SELECT COUNT(*)::int AS count
          FROM notifications n
          WHERE n.recipient_user_id = ${auth.user.id}
            AND (${includeArchived} = TRUE OR n.archived_at IS NULL)
            AND (${unreadOnly} = FALSE OR n.is_read = FALSE)
            AND (${category} = '' OR n.category = ${category})
            AND (${priority} = '' OR n.priority = ${priority})
            AND (${childId} = '' OR n.related_student_user_id = ${childId})
            AND (${q} = '' OR LOWER(n.title) LIKE ${`%${q}%`} OR LOWER(n.body) LIKE ${`%${q}%`})
        `,
        sql<{ count: number }[]>`
          SELECT COUNT(*)::int AS count
          FROM notifications
          WHERE recipient_user_id = ${auth.user.id}
            AND is_read = FALSE
            AND archived_at IS NULL
        `,
      ]);
      items = rows.map((r) => ({
        ...r,
        read_at: r.read_at ? toIsoStringSafe(r.read_at) : null,
        archived_at: r.archived_at ? toIsoStringSafe(r.archived_at) : null,
        created_at: toIsoStringSafe(r.created_at),
      }));
      total = countRows[0]?.count ?? 0;
      unreadCount = unreadRows[0]?.count ?? 0;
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
        WHERE recipient_user_id = ${auth.user.id}
          AND (${unreadOnly} = FALSE OR is_read = FALSE)
          AND (${category} = '' OR category = ${category})
          AND (${q} = '' OR LOWER(title) LIKE ${`%${q}%`} OR LOWER(body) LIKE ${`%${q}%`})
        ORDER BY created_at DESC
        LIMIT 100
      `;
      unreadCount = rows.filter((r) => !r.is_read).length;
      total = rows.length;
      items = rows.slice((page - 1) * pageSize, page * pageSize).map((r) => ({
        ...r,
        priority: "NORMAL",
        read_at: null,
        related_student_user_id: null,
        related_student_name: null,
        delivery_status: "DELIVERED",
        archived_at: null,
        created_at: toIsoStringSafe(r.created_at),
      }));
    }
  } catch {
    items = [];
  }

  return NextResponse.json({
    unreadCount,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    items,
    children,
    schemaReady: advancedReady,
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

  const parsed = notificationPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const sql = getSql();
  const advancedReady = await isAdvancedNotificationsReady(sql);

  if (parsed.data.markAll) {
    if (advancedReady) {
      await sql`
        UPDATE notifications
        SET is_read = TRUE, read_at = NOW()
        WHERE recipient_user_id = ${auth.user.id}
          AND is_read = FALSE
          AND archived_at IS NULL
      `;
    } else {
      await sql`
        UPDATE notifications
        SET is_read = TRUE, read_at = NOW()
        WHERE recipient_user_id = ${auth.user.id} AND is_read = FALSE
      `;
    }
    await markInAppDeliveryRead(sql, auth.user.id);
    const unreadRows = advancedReady
      ? await sql<{ count: number }[]>`
          SELECT COUNT(*)::int AS count FROM notifications
          WHERE recipient_user_id = ${auth.user.id} AND is_read = FALSE AND archived_at IS NULL
        `
      : await sql<{ count: number }[]>`
          SELECT COUNT(*)::int AS count FROM notifications
          WHERE recipient_user_id = ${auth.user.id} AND is_read = FALSE
        `;
    return NextResponse.json({ ok: true, unreadCount: unreadRows[0]?.count ?? 0 });
  }

  if (parsed.data.id) {
    let updatedRows: { id: string }[] = [];
    if (parsed.data.archive && advancedReady) {
      updatedRows = await sql<{ id: string }[]>`
        UPDATE notifications
        SET archived_at = NOW()
        WHERE id = ${parsed.data.id} AND recipient_user_id = ${auth.user.id}
        RETURNING id
      `;
    } else {
      updatedRows = await sql<{ id: string }[]>`
        UPDATE notifications
        SET is_read = ${parsed.data.isRead},
            read_at = ${parsed.data.isRead ? new Date().toISOString() : null}
        WHERE id = ${parsed.data.id} AND recipient_user_id = ${auth.user.id}
        RETURNING id
      `;
      if (updatedRows.length > 0 && parsed.data.isRead) {
        await markInAppDeliveryRead(sql, auth.user.id, parsed.data.id);
      }
    }
    if (updatedRows.length === 0) {
      return NextResponse.json({ error: "notFound" }, { status: 404 });
    }
  }

  const unreadRows = advancedReady
    ? await sql<{ count: number }[]>`
        SELECT COUNT(*)::int AS count FROM notifications
        WHERE recipient_user_id = ${auth.user.id} AND is_read = FALSE AND archived_at IS NULL
      `
    : await sql<{ count: number }[]>`
        SELECT COUNT(*)::int AS count FROM notifications
        WHERE recipient_user_id = ${auth.user.id} AND is_read = FALSE
      `;
  return NextResponse.json({ ok: true, unreadCount: unreadRows[0]?.count ?? 0 });
}
