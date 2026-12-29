import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getSql, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { emitModuleEventNotification } from "@/lib/db/notifications";
import { announcementSchema } from "@/lib/validation";

export async function GET() {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const sql = getSql();
  const rows = await sql`
    SELECT id, title_en, title_gu, title_hi, body_en, body_gu, body_hi,
           target_scope, target_id, is_important, is_published, is_public,
           published_at, expires_at
    FROM announcements
    ORDER BY is_important DESC, published_at DESC
  `;

  return NextResponse.json({
    items: rows.map((r) => ({
      ...r,
      is_important: r.is_important ? 1 : 0,
      is_published: r.is_published ? 1 : 0,
      is_public: r.is_public ? 1 : 0,
      published_at: new Date(r.published_at as string | Date).toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = announcementSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const id = crypto.randomUUID();

  await runInTransaction(async (tx) => {
    await tx`
      INSERT INTO announcements (
        id, title_en, title_gu, title_hi, body_en, body_gu, body_hi,
        target_scope, target_id, is_important, is_published, is_public, expires_at, created_by
      ) VALUES (
        ${id}, ${d.titleEn}, ${d.titleGu || d.titleEn}, ${d.titleHi || d.titleEn},
        ${d.bodyEn}, ${d.bodyGu || d.bodyEn}, ${d.bodyHi || d.bodyEn},
        ${d.targetScope}, ${d.targetScope === "ALL" ? null : d.targetId || null},
        ${Boolean(d.isImportant)}, ${Boolean(d.isPublished)},
        ${Boolean(d.isPublic && d.targetScope === "ALL")},
        ${d.expiresAt || null}, ${auth.user.id}
      )
    `;

    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "ANNOUNCEMENT_CREATED",
      entityType: "ANNOUNCEMENT",
      entityId: id,
      newValue: { titleEn: d.titleEn, targetScope: d.targetScope, isImportant: d.isImportant, isPublic: d.isPublic },
    });
  });

  if (d.isPublished) {
    await emitModuleEventNotification({
      settingKey: "autoAnnouncement",
      category: d.isImportant ? "IMPORTANT" : "ANNOUNCEMENT",
      priority: d.isImportant ? "IMPORTANT" : "NORMAL",
      title: d.titleEn,
      body: d.bodyEn.slice(0, 320),
      linkPath: "/student/announcements",
      sourceType: "ANNOUNCEMENT",
      sourceId: id,
      senderUserId: auth.user.id,
      target:
        d.targetScope === "ALL"
          ? { allStudents: true }
          : d.targetScope === "COURSE"
          ? { courseId: d.targetId || null }
          : d.targetScope === "BATCH"
          ? { batchId: d.targetId || null }
          : { allStudents: true },
      dedupePrefix: `ANN:${id}`,
    });
  }

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
