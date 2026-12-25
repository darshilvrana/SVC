import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { getSql, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { getTeacherAssignments, matchesTeacherAssignment } from "@/lib/db/teachers";
import { reviewSubmissionSchema } from "@/lib/validation";

async function canManageAssignment(userId: string, role: string, assignmentId: string): Promise<boolean> {
  const sql = getSql();
  const rows = await sql<{ course_id: string; batch_id: string | null }[]>`
    SELECT course_id, batch_id FROM assignments WHERE id = ${assignmentId} LIMIT 1
  `;
  const a = rows[0];
  if (!a) return false;
  if (role === "OWNER" || role === "ADMIN") return true;
  if (role === "TEACHER") {
    const teacherAssignments = await getTeacherAssignments(userId, true);
    return matchesTeacherAssignment(teacherAssignments, a.course_id, a.batch_id);
  }
  return false;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!(await canManageAssignment(auth.user.id, auth.user.role, id))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const sql = getSql();
  const rows = await sql`
    SELECT sub.*, u.full_name AS student_name, sp.student_code
    FROM assignment_submissions sub
    JOIN users u ON u.id = sub.student_user_id
    JOIN student_profiles sp ON sp.user_id = u.id
    WHERE sub.assignment_id = ${id}
    ORDER BY sub.submitted_at DESC
  `;

  return NextResponse.json({ items: rows.map((r) => ({ ...r })) });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!(await canManageAssignment(auth.user.id, auth.user.role, id))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  let body: { submissionId?: string; feedback?: string; score?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  if (!body.submissionId) {
    return NextResponse.json({ error: "submissionIdRequired" }, { status: 400 });
  }

  const parsed = reviewSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  await runInTransaction(async (tx) => {
    await tx`
      UPDATE assignment_submissions
      SET status = 'REVIEWED',
          feedback = ${parsed.data.feedback || null},
          score = ${parsed.data.score || null},
          reviewed_by = ${auth.user.id},
          reviewed_at = NOW(),
          updated_at = NOW()
      WHERE id = ${body.submissionId!} AND assignment_id = ${id}
    `;
    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "SUBMISSION_REVIEWED",
      entityType: "ASSIGNMENT_SUBMISSION",
      entityId: body.submissionId!,
      newValue: { assignmentId: id, score: parsed.data.score || null },
    });
  });

  return NextResponse.json({ ok: true });
}
