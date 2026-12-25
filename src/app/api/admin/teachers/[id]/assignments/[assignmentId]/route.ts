import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; assignmentId: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id, assignmentId } = await context.params;

  let removed = false;
  await runInTransaction(async (tx) => {
    const rows = await tx<{ id: string; course_id: string; subject_id: string | null; batch_id: string | null }[]>`
      DELETE FROM teacher_assignments
      WHERE id = ${assignmentId} AND teacher_user_id = ${id}
      RETURNING id, course_id, subject_id, batch_id
    `;
    if (rows[0]) {
      removed = true;
      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "TEACHER_ASSIGNMENT_REMOVED",
        entityType: "TEACHER_ASSIGNMENT",
        entityId: assignmentId,
        previousValue: {
          teacherUserId: id,
          courseId: rows[0].course_id,
          subjectId: rows[0].subject_id,
          batchId: rows[0].batch_id,
        },
      });
    }
  });

  if (!removed) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
