import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getDb, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { scheduleSchema } from "@/lib/validation";

export async function GET() {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM schedules ORDER BY event_date DESC, created_at DESC")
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

  const parsed = scheduleSchema.safeParse(body);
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
      `INSERT INTO schedules (
        id, title_en, title_gu, title_hi, event_type, event_date, start_time, end_time,
        description_en, target_scope, target_id, is_published, is_public, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      d.titleEn,
      d.titleGu || d.titleEn,
      d.titleHi || d.titleEn,
      d.eventType,
      d.eventDate,
      d.startTime || null,
      d.endTime || null,
      d.descriptionEn || "",
      d.targetScope,
      d.targetScope === "ALL" ? null : d.targetId || null,
      d.isPublished ? 1 : 0,
      d.isPublic && d.targetScope === "ALL" ? 1 : 0,
      auth.user.id
    );

    writeAuditLog(db, {
      actorUserId: auth.user.id,
      action: "SCHEDULE_CREATED",
      entityType: "SCHEDULE",
      entityId: id,
      newValue: { titleEn: d.titleEn, eventType: d.eventType, eventDate: d.eventDate, targetScope: d.targetScope },
    });
  });

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
