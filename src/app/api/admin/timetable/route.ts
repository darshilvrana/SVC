import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getSql, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { timetableEntrySchema } from "@/lib/validation";

export async function GET(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const courseId = (searchParams.get("courseId") ?? "").trim();

  const sql = getSql();
  const rows = courseId
    ? await sql`
        SELECT t.*, s.name_en AS subject_en, s.name_gu AS subject_gu, s.name_hi AS subject_hi,
               c.name_en AS course_en, b.name AS batch_name
        FROM timetable_entries t
        JOIN subjects s ON s.id = t.subject_id
        JOIN courses c ON c.id = t.course_id
        LEFT JOIN batches b ON b.id = t.batch_id
        WHERE t.course_id = ${courseId}
        ORDER BY t.weekday ASC, t.start_time ASC
      `
    : await sql`
        SELECT t.*, s.name_en AS subject_en, s.name_gu AS subject_gu, s.name_hi AS subject_hi,
               c.name_en AS course_en, b.name AS batch_name
        FROM timetable_entries t
        JOIN subjects s ON s.id = t.subject_id
        JOIN courses c ON c.id = t.course_id
        LEFT JOIN batches b ON b.id = t.batch_id
        ORDER BY t.weekday ASC, t.start_time ASC
      `;

  return NextResponse.json({
    items: rows.map((r) => ({ ...r, is_published: r.is_published ? 1 : 0 })),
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

  const parsed = timetableEntrySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const id = crypto.randomUUID();
  const batchVal = d.batchId || null;

  try {
    await runInTransaction(async (tx) => {
      const conflicts = await tx`
        SELECT id FROM timetable_entries
        WHERE course_id = ${d.courseId}
          AND weekday = ${d.weekday}
          AND (batch_id IS NULL OR ${batchVal}::text IS NULL OR batch_id = ${batchVal})
          AND start_time < ${d.endTime}
          AND end_time > ${d.startTime}
        LIMIT 1
      `;
      if (conflicts.length > 0) throw new Error("TIME_CONFLICT");

      await tx`
        INSERT INTO timetable_entries (
          id, course_id, batch_id, subject_id, weekday, start_time, end_time,
          teacher_name, room, is_published, created_by
        ) VALUES (
          ${id}, ${d.courseId}, ${batchVal}, ${d.subjectId}, ${d.weekday},
          ${d.startTime}, ${d.endTime}, ${d.teacherName || null}, ${d.room || null},
          ${Boolean(d.isPublished)}, ${auth.user.id}
        )
      `;

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "TIMETABLE_CREATED",
        entityType: "TIMETABLE",
        entityId: id,
        newValue: d,
      });
    });
  } catch (err) {
    if (err instanceof Error && err.message === "TIME_CONFLICT") {
      return NextResponse.json({ error: "timeConflict" }, { status: 409 });
    }
    return NextResponse.json({ error: "createFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
