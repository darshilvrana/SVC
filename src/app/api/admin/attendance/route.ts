import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getDb, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { attendanceBatchSchema } from "@/lib/validation";

export async function GET(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const date = (searchParams.get("date") ?? new Date().toISOString().slice(0, 10)).trim();
  const courseId = (searchParams.get("courseId") ?? "").trim();
  const batchId = (searchParams.get("batchId") ?? "").trim();
  const sessionLabel = (searchParams.get("sessionLabel") ?? "DEFAULT").trim() || "DEFAULT";

  const conditions: string[] = ["u.role = 'STUDENT'", "u.status = 'ACTIVE'"];
  const params: string[] = [];

  if (courseId) {
    conditions.push("sp.course_id = ?");
    params.push(courseId);
  }
  if (batchId) {
    conditions.push("sp.batch_id = ?");
    params.push(batchId);
  }

  const db = getDb();
  const students = db
    .prepare(
      `SELECT u.id, u.full_name, sp.student_code, sp.course_id, sp.batch_id,
              c.name_en as course_name, b.name as batch_name,
              ar.status as attendance_status, ar.note
       FROM users u
       JOIN student_profiles sp ON sp.user_id = u.id
       LEFT JOIN courses c ON c.id = sp.course_id
       LEFT JOIN batches b ON b.id = sp.batch_id
       LEFT JOIN attendance_records ar
         ON ar.student_user_id = u.id AND ar.attendance_date = ? AND ar.session_label = ?
       WHERE ${conditions.join(" AND ")}
       ORDER BY u.full_name ASC`
    )
    .all(date, sessionLabel, ...params);

  return NextResponse.json({ date, sessionLabel, items: students });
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

  const parsed = attendanceBatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  runInTransaction((db) => {
    const upsert = db.prepare(
      `INSERT INTO attendance_records (
        id, student_user_id, course_id, batch_id, attendance_date, session_label, status, note, recorded_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(student_user_id, attendance_date, session_label) DO UPDATE SET
        status = excluded.status,
        note = excluded.note,
        recorded_by = excluded.recorded_by,
        updated_at = datetime('now')`
    );

    for (const rec of d.records) {
      upsert.run(
        crypto.randomUUID(),
        rec.studentUserId,
        d.courseId || null,
        d.batchId || null,
        d.attendanceDate,
        d.sessionLabel,
        rec.status,
        rec.note || null,
        auth.user.id
      );
    }

    writeAuditLog(db, {
      actorUserId: auth.user.id,
      action: "ATTENDANCE_RECORDED",
      entityType: "ATTENDANCE",
      entityId: `${d.attendanceDate}:${d.sessionLabel}`,
      newValue: {
        date: d.attendanceDate,
        sessionLabel: d.sessionLabel,
        count: d.records.length,
      },
    });
  });

  return NextResponse.json({ ok: true, count: d.records.length });
}
