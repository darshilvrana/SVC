import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiStudent } from "@/lib/auth/guards";
import { getSql, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { submitAssignmentSchema } from "@/lib/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiStudent();
  if (auth.error) return auth.error;

  const { id: assignmentId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = submitAssignmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const d = parsed.data;
  if (!d.answerText?.trim() && !d.attachmentDocumentId) {
    return NextResponse.json({ error: "submissionEmpty" }, { status: 400 });
  }

  const sql = getSql();
  const rows = await sql<{ id: string; due_date: string }[]>`
    SELECT a.id, a.due_date::text
    FROM assignments a
    JOIN student_profiles sp ON sp.user_id = ${auth.user.id}
    WHERE a.id = ${assignmentId}
      AND a.status = 'PUBLISHED'
      AND a.course_id = sp.course_id
      AND (a.batch_id IS NULL OR a.batch_id = sp.batch_id)
    LIMIT 1
  `;

  if (!rows[0]) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const today = new Date().toISOString().slice(0, 10);
  const due = String(rows[0].due_date).slice(0, 10);
  const status = today > due ? "LATE" : "SUBMITTED";

  await runInTransaction(async (tx) => {
    await tx`
      INSERT INTO assignment_submissions (
        id, assignment_id, student_user_id, answer_text, attachment_document_id, status
      ) VALUES (
        ${crypto.randomUUID()}, ${assignmentId}, ${auth.user.id},
        ${d.answerText || null}, ${d.attachmentDocumentId || null}, ${status}
      )
      ON CONFLICT (assignment_id, student_user_id) DO UPDATE SET
        answer_text = EXCLUDED.answer_text,
        attachment_document_id = COALESCE(EXCLUDED.attachment_document_id, assignment_submissions.attachment_document_id),
        status = EXCLUDED.status,
        submitted_at = NOW(),
        updated_at = NOW()
    `;
    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "ASSIGNMENT_SUBMITTED",
      entityType: "ASSIGNMENT_SUBMISSION",
      entityId: assignmentId,
      newValue: { status },
    });
  });

  return NextResponse.json({ ok: true, status });
}
