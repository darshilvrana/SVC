import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { listQuestionsForUser } from "@/lib/db/phase5b";
import { getTeacherAssignments, matchesTeacherAssignment } from "@/lib/db/teachers";
import { createQuestionSchema } from "@/lib/validation-5b";

export async function GET(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  // CRITICAL: Students and Parents must NEVER access the question bank (prevents answer leakage)
  if (auth.user.role !== "OWNER" && auth.user.role !== "ADMIN" && auth.user.role !== "TEACHER") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const items = await listQuestionsForUser(auth.user, {
    courseId: searchParams.get("courseId") ?? "",
    subjectId: searchParams.get("subjectId") ?? "",
    q: searchParams.get("q") ?? "",
  });

  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const isAdmin = auth.user.role === "OWNER" || auth.user.role === "ADMIN";
  const isTeacher = auth.user.role === "TEACHER";
  if (!isAdmin && !isTeacher) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = createQuestionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  if (isTeacher) {
    const assignments = await getTeacherAssignments(auth.user.id, true);
    if (!matchesTeacherAssignment(assignments, d.courseId, null)) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  }

  const id = crypto.randomUUID();
  await runInTransaction(async (tx) => {
    await tx`
      INSERT INTO questions (
        id, course_id, subject_id, chapter_id, question_type, difficulty,
        prompt, options_json, correct_answer, explanation, marks, negative_marks,
        tags, status, created_by
      ) VALUES (
        ${id}, ${d.courseId}, ${d.subjectId}, ${d.chapterId || null},
        ${d.questionType}, ${d.difficulty}, ${d.prompt},
        ${d.options ? JSON.stringify(d.options) : null}::jsonb,
        ${d.correctAnswer || null}, ${d.explanation || null},
        ${d.marks}, ${d.negativeMarks}, ${d.tags || null}, ${d.status}, ${auth.user.id}
      )
    `;
    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "QUESTION_CREATED",
      entityType: "QUESTION",
      entityId: id,
      newValue: { courseId: d.courseId, subjectId: d.subjectId, questionType: d.questionType },
    });
  });

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
