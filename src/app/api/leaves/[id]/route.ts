import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { getSql, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { isParentLinkedToStudent } from "@/lib/db/stage3";
import { getTeacherAssignments, matchesTeacherAssignment } from "@/lib/db/teachers";
import { reviewLeaveRequestSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = reviewLeaveRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const d = parsed.data;
  const sql = getSql();
  const rows = await sql<
    {
      id: string;
      student_user_id: string;
      status: string;
      course_id: string | null;
      batch_id: string | null;
    }[]
  >`
    SELECT lr.id, lr.student_user_id, lr.status, sp.course_id, sp.batch_id
    FROM leave_requests lr
    JOIN student_profiles sp ON sp.user_id = lr.student_user_id
    WHERE lr.id = ${id}
    LIMIT 1
  `;
  const lr = rows[0];
  if (!lr) return NextResponse.json({ error: "notFound" }, { status: 404 });

  if (d.status === "CANCELLED") {
    const isOwnerStudent = auth.user.role === "STUDENT" && lr.student_user_id === auth.user.id;
    const isLinkedParent =
      auth.user.role === "PARENT" &&
      (await isParentLinkedToStudent(auth.user.id, lr.student_user_id, true));
    const isAdmin = auth.user.role === "OWNER" || auth.user.role === "ADMIN";
    if (!isOwnerStudent && !isLinkedParent && !isAdmin) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
    if (lr.status !== "PENDING" && !isAdmin) {
      return NextResponse.json({ error: "cannotCancelReviewed" }, { status: 400 });
    }
  } else {
    const isAdmin = auth.user.role === "OWNER" || auth.user.role === "ADMIN";
    let isAuthorizedTeacher = false;
    if (auth.user.role === "TEACHER" && lr.course_id) {
      const teacherAssignments = await getTeacherAssignments(auth.user.id, true);
      isAuthorizedTeacher = matchesTeacherAssignment(teacherAssignments, lr.course_id, lr.batch_id);
    }
    if (!isAdmin && !isAuthorizedTeacher) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  }

  await runInTransaction(async (tx) => {
    await tx`
      UPDATE leave_requests
      SET status = ${d.status},
          review_comment = ${d.reviewComment || null},
          reviewed_by = ${auth.user.id},
          reviewed_at = NOW(),
          updated_at = NOW()
      WHERE id = ${id}
    `;
    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: `LEAVE_${d.status}`,
      entityType: "LEAVE_REQUEST",
      entityId: id,
      previousValue: { status: lr.status },
      newValue: { status: d.status, reviewComment: d.reviewComment || null },
    });
  });

  return NextResponse.json({ ok: true, status: d.status });
}
