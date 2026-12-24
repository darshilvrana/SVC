import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getSql, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { scheduleSchema } from "@/lib/validation";

export async function GET() {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const sql = getSql();
  const rows = await sql`
    SELECT id, title_en, title_gu, title_hi, event_type, event_date,
           start_time, end_time, description_en, target_scope, target_id,
           is_published, is_public
    FROM schedules
    ORDER BY event_date DESC, created_at DESC
  `;

  return NextResponse.json({
    items: rows.map((r) => ({
      ...r,
      is_published: r.is_published ? 1 : 0,
      is_public: r.is_public ? 1 : 0,
      event_date:
        r.event_date instanceof Date
          ? r.event_date.toISOString().slice(0, 10)
          : String(r.event_date).slice(0, 10),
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

  const parsed = scheduleSchema.safeParse(body);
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
      INSERT INTO schedules (
        id, title_en, title_gu, title_hi, event_type, event_date, start_time, end_time,
        description_en, target_scope, target_id, is_published, is_public, created_by
      ) VALUES (
        ${id}, ${d.titleEn}, ${d.titleGu || d.titleEn}, ${d.titleHi || d.titleEn},
        ${d.eventType}, ${d.eventDate}, ${d.startTime || null}, ${d.endTime || null},
        ${d.descriptionEn || ""}, ${d.targetScope}, ${d.targetScope === "ALL" ? null : d.targetId || null},
        ${Boolean(d.isPublished)}, ${Boolean(d.isPublic && d.targetScope === "ALL")}, ${auth.user.id}
      )
    `;

    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "SCHEDULE_CREATED",
      entityType: "SCHEDULE",
      entityId: id,
      newValue: { titleEn: d.titleEn, eventType: d.eventType, eventDate: d.eventDate, targetScope: d.targetScope, isPublic: d.isPublic },
    });
  });

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
