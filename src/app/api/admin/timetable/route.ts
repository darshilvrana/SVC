import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getDb, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { timetableEntrySchema } from "@/lib/validation";

export async function GET(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const courseId = (searchParams.get("courseId") ?? "").trim();

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT t.*, s.name_en as subject_en, s.name_gu as subject_gu, s.name_hi as subject_hi,
              c.name_en as course_en, b.name as batch_name
       FROM timetable_entries t
       JOIN subjects s ON s.id = t.subject_id
       JOIN courses c ON c.id = t.course_id
       LEFT JOIN batches b ON b.id = t.batch_id
       ${courseId ? "WHERE t.course_id = ?" : ""}
       ORDER BY t.weekday ASC, t.start_time ASC`
    )
    .all(...(courseId ? [courseId] : []));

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
    runInTransaction((db) => {
      // Conflict check: overlapping slot for same course, batch (or global batch), and weekday
      const conflict = db
        .prepare(
          `SELECT id FROM timetable_entries
           WHERE course_id = ?
             AND weekday = ?
             AND (batch_id IS NULL OR ? IS NULL OR batch_id = ?)
             AND start_time < ? AND end_time > ?
           LIMIT 1`
        )
        .get(d.courseId, d.weekday, batchVal, batchVal, d.endTime, d.startTime);

      if (conflict) throw new Error("TIME_CONFLICT");

      db.prepare(
        `INSERT INTO timetable_entries (
          id, course_id, batch_id, subject_id, weekday, start_time, end_time, teacher_name, room, is_published, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        d.courseId,
        batchVal,
        d.subjectId,
        d.weekday,
        d.startTime,
        d.endTime,
        d.teacherName || null,
        d.room || null,
        d.isPublished ? 1 : 0,
        auth.user.id
      );

      writeAuditLog(db, {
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
