import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin, requireApiUser } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { emitModuleEventNotification } from "@/lib/db/notifications";
import { listExaminationsForUser } from "@/lib/db/phase5b";
import { createExamSchema } from "@/lib/validation-5b";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const items = await listExaminationsForUser(auth.user);
  return NextResponse.json({ items });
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

  const parsed = createExamSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  if (d.passingMarks > d.totalMarks) {
    return NextResponse.json({ error: "passingExceedsTotal" }, { status: 400 });
  }

  const examId = crypto.randomUUID();
  await runInTransaction(async (tx) => {
    await tx`
      INSERT INTO examinations (
        id, name, exam_type, academic_year, course_id, batch_id, total_marks, passing_marks,
        duration_minutes, exam_date, instructions, publish_rankings, status, created_by,
        published_at
      ) VALUES (
        ${examId}, ${d.name}, ${d.examType}, ${d.academicYear}, ${d.courseId}, ${d.batchId || null},
        ${d.totalMarks}, ${d.passingMarks}, ${d.durationMinutes ?? null},
        ${d.examDate || null}::date, ${d.instructions || null}, ${d.publishRankings},
        ${d.status}, ${auth.user.id}, ${d.status === "PUBLISHED" ? new Date().toISOString() : null}
      )
    `;

    for (const sub of d.subjects) {
      await tx`
        INSERT INTO exam_subjects (id, examination_id, subject_id, max_marks, passing_marks, exam_date)
        VALUES (${crypto.randomUUID()}, ${examId}, ${sub.subjectId}, ${sub.maxMarks}, ${sub.passingMarks}, ${sub.examDate || null}::date)
        ON CONFLICT (examination_id, subject_id) DO NOTHING
      `;
    }

    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "EXAM_CREATED",
      entityType: "EXAMINATION",
      entityId: examId,
      newValue: { name: d.name, courseId: d.courseId, examType: d.examType, status: d.status },
    });
  });

  if (d.status === "SCHEDULED" || d.status === "PUBLISHED") {
    await emitModuleEventNotification({
      settingKey: "autoExam",
      category: "EXAM",
      priority: "IMPORTANT",
      title: `Examination: ${d.name}`,
      body: d.examDate
        ? `Scheduled on ${d.examDate}. Please check your portal for syllabus & details.`
        : "A new examination has been scheduled. Please check your portal for details.",
      linkPath: "/student/exams",
      sourceType: "EXAM",
      sourceId: examId,
      senderUserId: auth.user.id,
      target: { courseId: d.courseId, batchId: d.batchId || null },
      dedupePrefix: `EXAM:${examId}`,
    });
  }

  return NextResponse.json({ ok: true, id: examId }, { status: 201 });
}
