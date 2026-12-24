import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getDb, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { announcementSchema } from "@/lib/validation";

export async function GET() {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM announcements ORDER BY is_important DESC, published_at DESC")
    .all();

  return NextResponse.json({ items: rows });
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

  runInTransaction((db) => {
    db.prepare(
      `INSERT INTO announcements (
        id, title_en, title_gu, title_hi, body_en, body_gu, body_hi,
        target_scope, target_id, is_important, is_published, is_public, expires_at, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      d.titleEn,
      d.titleGu || d.titleEn,
      d.titleHi || d.titleEn,
      d.bodyEn,
      d.bodyGu || d.bodyEn,
      d.bodyHi || d.bodyEn,
      d.targetScope,
      d.targetScope === "ALL" ? null : d.targetId || null,
      d.isImportant ? 1 : 0,
      d.isPublished ? 1 : 0,
      d.isPublic && d.targetScope === "ALL" ? 1 : 0,
      d.expiresAt || null,
      auth.user.id
    );

    writeAuditLog(db, {
      actorUserId: auth.user.id,
      action: "ANNOUNCEMENT_CREATED",
      entityType: "ANNOUNCEMENT",
      entityId: id,
      newValue: { titleEn: d.titleEn, targetScope: d.targetScope, isImportant: d.isImportant },
    });
  });

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
