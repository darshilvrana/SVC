import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { listOnlineTestsForUser } from "@/lib/db/phase5b";
import { getTeacherAssignments, matchesTeacherAssignment } from "@/lib/db/teachers";
import { createTestSchema } from "@/lib/validation-5b";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const items = await listOnlineTestsForUser(auth.user);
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

  const parsed = createTestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const d = parsed.data;
  if (isTeacher) {
    const assignments = await getTeacherAssignments(auth.user.id, true);
    if (!matchesTeacherAssignment(assignments, d.courseId, d.batchId || null)) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  }

  const testId = crypto.randomUUID();
  await runInTransaction(async (tx) => {
    await tx`
      INSERT INTO online_tests (
        id, title, description, instructions, course_id, subject_id, batch_id,
        duration_minutes, starts_at, ends_at, max_attempts, negative_marking,
        results_released, status, created_by
      ) VALUES (
        ${testId}, ${d.title}, ${d.description || null}, ${d.instructions || null},
        ${d.courseId}, ${d.subjectId || null}, ${d.batchId || null},
        ${d.durationMinutes},
        ${d.startsAt ? new Date(d.startsAt).toISOString() : null},
        ${d.endsAt ? new Date(d.endsAt).toISOString() : null},
        ${d.maxAttempts}, ${d.negativeMarking}, ${d.resultsReleased}, ${d.status}, ${auth.user.id}
      )
    `;

    for (let i = 0; i < d.questionIds.length; i++) {
      await tx`
        INSERT INTO online_test_questions (id, test_id, question_id, sort_order)
        VALUES (${crypto.randomUUID()}, ${testId}, ${d.questionIds[i]}, ${i})
        ON CONFLICT (test_id, question_id) DO NOTHING
      `;
    }

    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "ONLINE_TEST_CREATED",
      entityType: "ONLINE_TEST",
      entityId: testId,
      newValue: { title: d.title, questionCount: d.questionIds.length, durationMinutes: d.durationMinutes },
    });
  });

  return NextResponse.json({ ok: true, id: testId }, { status: 201 });
}
