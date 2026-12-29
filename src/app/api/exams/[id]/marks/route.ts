import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { getSql, runInTransaction, toNumber } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { emitModuleEventNotification } from "@/lib/db/notifications";
import { getExamResultsSummary } from "@/lib/db/phase5b";
import { isParentLinkedToStudent } from "@/lib/db/stage3";
import { getTeacherAssignments, matchesTeacherAssignment } from "@/lib/db/teachers";
import { saveMarksSchema } from "@/lib/validation-5b";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { id: examId } = await context.params;
  const sql = getSql();
  const examRows = await sql<{ id: string; course_id: string; batch_id: string | null; status: string }[]>`
    SELECT id, course_id, batch_id, status FROM examinations WHERE id = ${examId} LIMIT 1
  `;
  const exam = examRows[0];
  if (!exam) return NextResponse.json({ error: "notFound" }, { status: 404 });

  if (auth.user.role === "OWNER" || auth.user.role === "ADMIN") {
    const results = await getExamResultsSummary(examId, false);
    return NextResponse.json({ items: results });
  }

  if (auth.user.role === "TEACHER") {
    const assignments = await getTeacherAssignments(auth.user.id, true);
    if (!matchesTeacherAssignment(assignments, exam.course_id, exam.batch_id)) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
    const results = await getExamResultsSummary(examId, false);
    return NextResponse.json({ items: results });
  }

  if (auth.user.role === "STUDENT") {
    if (exam.status !== "PUBLISHED") return NextResponse.json({ items: [] });
    const results = await getExamResultsSummary(examId, true);
    return NextResponse.json({
      items: results.filter((r) => r.studentUserId === auth.user.id),
    });
  }

  // PARENT: strictly verified linked children only
  if (exam.status !== "PUBLISHED") return NextResponse.json({ items: [] });
  const results = await getExamResultsSummary(examId, true);
  const filtered = [];
  for (const r of results) {
    if (await isParentLinkedToStudent(auth.user.id, r.studentUserId, true)) {
      filtered.push(r);
    }
  }
  return NextResponse.json({ items: filtered });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const isAdmin = auth.user.role === "OWNER" || auth.user.role === "ADMIN";
  const isTeacher = auth.user.role === "TEACHER";
  if (!isAdmin && !isTeacher) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { id: examId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = saveMarksSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const d = parsed.data;
  // Only ADMIN/OWNER can publish marks directly
  if (d.status === "PUBLISHED" && !isAdmin) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const sql = getSql();
  const subRows = await sql<{ id: string; max_marks: string; course_id: string; batch_id: string | null }[]>`
    SELECT es.id, es.max_marks::text, e.course_id, e.batch_id
    FROM exam_subjects es
    JOIN examinations e ON e.id = es.examination_id
    WHERE es.id = ${d.examSubjectId} AND es.examination_id = ${examId}
    LIMIT 1
  `;
  const sub = subRows[0];
  if (!sub) return NextResponse.json({ error: "examSubjectNotFound" }, { status: 404 });

  if (isTeacher) {
    const assignments = await getTeacherAssignments(auth.user.id, true);
    if (!matchesTeacherAssignment(assignments, sub.course_id, sub.batch_id)) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  }

  const maxMarks = toNumber(sub.max_marks);
  for (const entry of d.entries) {
    if (!entry.isAbsent && !entry.isExempt && entry.marksObtained !== null && entry.marksObtained !== undefined) {
      if (entry.marksObtained < 0 || entry.marksObtained > maxMarks) {
        return NextResponse.json({ error: "marksExceedMaximum" }, { status: 400 });
      }
    }
  }

  await runInTransaction(async (tx) => {
    for (const entry of d.entries) {
      const existing = await tx<{ id: string; marks_obtained: string | null; status: string }[]>`
        SELECT id, marks_obtained::text, status FROM exam_marks
        WHERE exam_subject_id = ${d.examSubjectId} AND student_user_id = ${entry.studentUserId}
        LIMIT 1
      `;

      const marksVal = entry.isAbsent || entry.isExempt ? null : (entry.marksObtained ?? null);
      if (existing[0]) {
        if (existing[0].status === "PUBLISHED" && !isAdmin) {
          throw new Error("CANNOT_EDIT_PUBLISHED");
        }
        await tx`
          UPDATE exam_marks
          SET marks_obtained = ${marksVal},
              is_absent = ${entry.isAbsent},
              is_exempt = ${entry.isExempt},
              status = ${d.status},
              remarks = ${entry.remarks || null},
              entered_by = ${auth.user.id},
              updated_at = NOW()
          WHERE id = ${existing[0].id}
        `;
        await tx`
          INSERT INTO exam_mark_revisions (
            id, exam_mark_id, previous_marks, new_marks, previous_status, new_status, reason, changed_by
          ) VALUES (
            ${crypto.randomUUID()}, ${existing[0].id},
            ${existing[0].marks_obtained !== null ? toNumber(existing[0].marks_obtained) : null},
            ${marksVal}, ${existing[0].status}, ${d.status},
            ${d.reason || "Mark update"}, ${auth.user.id}
          )
        `;
      } else {
        const markId = crypto.randomUUID();
        await tx`
          INSERT INTO exam_marks (
            id, exam_subject_id, student_user_id, marks_obtained, is_absent, is_exempt, status, remarks, entered_by
          ) VALUES (
            ${markId}, ${d.examSubjectId}, ${entry.studentUserId}, ${marksVal},
            ${entry.isAbsent}, ${entry.isExempt}, ${d.status}, ${entry.remarks || null}, ${auth.user.id}
          )
        `;
      }
    }

    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "EXAM_MARKS_SAVED",
      entityType: "EXAM_MARKS",
      entityId: d.examSubjectId,
      newValue: { examId, count: d.entries.length, status: d.status },
    });
  });

  if (d.status === "PUBLISHED") {
    const affectedStudentIds = Array.from(new Set(d.entries.map((e) => e.studentUserId)));
    await emitModuleEventNotification({
      settingKey: "autoResult",
      parentSettingKey: "notifyParentsOnResult",
      category: "RESULT",
      priority: "IMPORTANT",
      title: "Examination Result Published",
      body: "Your latest examination marks have been published. Open Exams to view your result.",
      linkPath: "/student/exams",
      sourceType: "RESULT",
      sourceId: d.examSubjectId,
      senderUserId: auth.user.id,
      target: { studentUserIds: affectedStudentIds },
      dedupePrefix: `RES:${examId}:${d.examSubjectId}`,
    });
  }

  return NextResponse.json({ ok: true, count: d.entries.length });
}
