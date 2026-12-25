import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { getTeacherAssignments, getTeacherDetail } from "@/lib/db/teachers";
import { teacherAssignmentSchema } from "@/lib/validation";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const teacher = await getTeacherDetail(id);
  if (!teacher) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  const assignments = await getTeacherAssignments(id, false);
  return NextResponse.json({ items: assignments });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = teacherAssignmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const assignmentId = crypto.randomUUID();

  try {
    await runInTransaction(async (tx) => {
      // Strictly verify the target user is an existing TEACHER
      const userRows = await tx<{ id: string; role: string }[]>`
        SELECT id, role FROM users WHERE id = ${id} LIMIT 1
      `;
      if (!userRows[0] || userRows[0].role !== "TEACHER") {
        throw new Error("NOT_A_TEACHER");
      }

      const courseRows = await tx`SELECT id FROM courses WHERE id = ${d.courseId} LIMIT 1`;
      if (courseRows.length === 0) throw new Error("COURSE_NOT_FOUND");

      if (d.subjectId) {
        const subRows = await tx`
          SELECT id FROM subjects WHERE id = ${d.subjectId} AND course_id = ${d.courseId} LIMIT 1
        `;
        if (subRows.length === 0) throw new Error("SUBJECT_MISMATCH");
      }

      if (d.batchId) {
        const batchRows = await tx`
          SELECT id FROM batches WHERE id = ${d.batchId} AND course_id = ${d.courseId} LIMIT 1
        `;
        if (batchRows.length === 0) throw new Error("BATCH_MISMATCH");
      }

      await tx`
        INSERT INTO teacher_assignments (
          id, teacher_user_id, course_id, subject_id, batch_id, academic_year, is_active, assigned_by
        ) VALUES (
          ${assignmentId}, ${id}, ${d.courseId}, ${d.subjectId || null}, ${d.batchId || null},
          ${d.academicYear}, TRUE, ${auth.user.id}
        )
      `;

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "TEACHER_ASSIGNED",
        entityType: "TEACHER_ASSIGNMENT",
        entityId: assignmentId,
        newValue: {
          teacherUserId: id,
          courseId: d.courseId,
          subjectId: d.subjectId || null,
          batchId: d.batchId || null,
          academicYear: d.academicYear,
        },
      });
    });
  } catch (err) {
    const pgCode = typeof err === "object" && err && "code" in err ? String((err as { code?: unknown }).code) : "";
    const msg = err instanceof Error ? err.message : "";
    if (pgCode === "23505") {
      return NextResponse.json({ error: "duplicateAssignment" }, { status: 409 });
    }
    if (msg === "NOT_A_TEACHER") {
      return NextResponse.json({ error: "notFound" }, { status: 404 });
    }
    if (msg === "COURSE_NOT_FOUND" || msg === "SUBJECT_MISMATCH" || msg === "BATCH_MISMATCH") {
      return NextResponse.json({ error: msg }, { status: 400 });
    }
    return NextResponse.json({ error: "createFailed" }, { status: 500 });
  }

  const assignments = await getTeacherAssignments(id, false);
  return NextResponse.json({ ok: true, id: assignmentId, items: assignments }, { status: 201 });
}
