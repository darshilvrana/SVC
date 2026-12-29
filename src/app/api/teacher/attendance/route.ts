import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiTeacher } from "@/lib/auth/guards";
import { getSql, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { emitModuleEventNotification } from "@/lib/db/notifications";
import { getTeacherAssignments, matchesTeacherAssignment } from "@/lib/db/teachers";
import { teacherAttendanceSchema } from "@/lib/validation";

export async function GET(request: Request) {
  const auth = await requireApiTeacher();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const date = (searchParams.get("date") ?? new Date().toISOString().slice(0, 10)).trim();
  const courseId = (searchParams.get("courseId") ?? "").trim();
  const batchId = (searchParams.get("batchId") ?? "").trim();
  const sessionLabel = (searchParams.get("sessionLabel") ?? "DEFAULT").trim() || "DEFAULT";

  if (!courseId) {
    return NextResponse.json({ error: "courseRequired" }, { status: 400 });
  }

  const assignments = await getTeacherAssignments(auth.user.id, true);
  if (!matchesTeacherAssignment(assignments, courseId, batchId || null)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const sql = getSql();
  const rows = await sql`
    SELECT u.id, u.full_name, sp.student_code, sp.course_id, sp.batch_id,
           c.name_en AS course_name, b.name AS batch_name,
           ar.status AS attendance_status, ar.note
    FROM users u
    JOIN student_profiles sp ON sp.user_id = u.id
    LEFT JOIN courses c ON c.id = sp.course_id
    LEFT JOIN batches b ON b.id = sp.batch_id
    LEFT JOIN attendance_records ar
      ON ar.student_user_id = u.id
     AND ar.attendance_date = ${date}::date
     AND ar.session_label = ${sessionLabel}
    WHERE u.role = 'STUDENT'
      AND u.status = 'ACTIVE'
      AND sp.course_id = ${courseId}
      AND (${batchId} = '' OR sp.batch_id = ${batchId})
    ORDER BY u.full_name ASC
  `;

  return NextResponse.json({
    date,
    sessionLabel,
    items: rows.map((r) => ({ ...r })),
  });
}

export async function POST(request: Request) {
  const auth = await requireApiTeacher();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = teacherAttendanceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const assignments = await getTeacherAssignments(auth.user.id, true);
  if (!matchesTeacherAssignment(assignments, d.courseId, d.batchId || null)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const sql = getSql();
  const submittedIds = [...new Set(d.records.map((r) => r.studentUserId))];

  // Verify every submitted student actually belongs to the authorized course/batch
  const allowedRows = await sql<{ id: string }[]>`
    SELECT u.id
    FROM users u
    JOIN student_profiles sp ON sp.user_id = u.id
    WHERE u.role = 'STUDENT'
      AND u.status = 'ACTIVE'
      AND sp.course_id = ${d.courseId}
      AND (${d.batchId ?? ""} = '' OR sp.batch_id = ${d.batchId ?? ""})
      AND u.id = ANY(${submittedIds})
  `;
  const allowedSet = new Set(allowedRows.map((r) => r.id));
  const unauthorized = submittedIds.filter((sid) => !allowedSet.has(sid));
  if (unauthorized.length > 0) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  await runInTransaction(async (tx) => {
    for (const rec of d.records) {
      await tx`
        INSERT INTO attendance_records (
          id, student_user_id, course_id, batch_id, attendance_date, session_label, status, note, recorded_by
        ) VALUES (
          ${crypto.randomUUID()}, ${rec.studentUserId}, ${d.courseId}, ${d.batchId || null},
          ${d.attendanceDate}::date, ${d.sessionLabel}, ${rec.status}, ${rec.note || null}, ${auth.user.id}
        )
        ON CONFLICT (student_user_id, attendance_date, session_label) DO UPDATE SET
          status = EXCLUDED.status,
          note = EXCLUDED.note,
          recorded_by = EXCLUDED.recorded_by,
          updated_at = NOW()
      `;
    }

    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "TEACHER_ATTENDANCE_RECORDED",
      entityType: "ATTENDANCE",
      entityId: `${d.attendanceDate}:${d.sessionLabel}:${d.courseId}`,
      newValue: {
        date: d.attendanceDate,
        sessionLabel: d.sessionLabel,
        courseId: d.courseId,
        batchId: d.batchId || null,
        count: d.records.length,
      },
    });
  });

  const absentIds = d.records.filter((r) => r.status === "ABSENT").map((r) => r.studentUserId);
  if (absentIds.length > 0) {
    await emitModuleEventNotification({
      settingKey: "autoAttendanceAbsent",
      parentSettingKey: "notifyParentsOnAbsent",
      category: "ATTENDANCE",
      priority: "HIGH",
      title: `Absent Marked (${d.attendanceDate})`,
      body: `Attendance was marked Absent for ${d.attendanceDate} (${d.sessionLabel}).`,
      linkPath: "/student/attendance",
      sourceType: "ATTENDANCE",
      sourceId: `${d.attendanceDate}:${d.sessionLabel}`,
      senderUserId: auth.user.id,
      target: { studentUserIds: absentIds },
      dedupePrefix: `ATT_ABS:${d.attendanceDate}:${d.sessionLabel}`,
    });
  }

  return NextResponse.json({ ok: true, count: d.records.length });
}
