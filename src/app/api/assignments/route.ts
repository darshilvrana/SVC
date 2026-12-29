import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { getSql, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { emitModuleEventNotification } from "@/lib/db/notifications";
import { listAssignmentsForUser } from "@/lib/db/stage3";
import { getTeacherAssignments, matchesTeacherAssignment } from "@/lib/db/teachers";
import { createAssignmentSchema } from "@/lib/validation";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const items = await listAssignmentsForUser(auth.user);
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

  const parsed = createAssignmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  if (isTeacher) {
    const assignments = await getTeacherAssignments(auth.user.id, true);
    if (!matchesTeacherAssignment(assignments, d.courseId, d.batchId || null)) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  }

  const id = crypto.randomUUID();
  const sql = getSql();
  const courseExists = await sql`SELECT id FROM courses WHERE id = ${d.courseId} LIMIT 1`;
  if (courseExists.length === 0) {
    return NextResponse.json({ error: "courseNotFound" }, { status: 400 });
  }

  await runInTransaction(async (tx) => {
    await tx`
      INSERT INTO assignments (
        id, title, description, instructions, course_id, subject_id, batch_id,
        issue_date, due_date, status, attachment_document_id, created_by
      ) VALUES (
        ${id}, ${d.title}, ${d.description}, ${d.instructions || null},
        ${d.courseId}, ${d.subjectId || null}, ${d.batchId || null},
        ${d.issueDate}::date, ${d.dueDate}::date, ${d.status},
        ${d.attachmentDocumentId || null}, ${auth.user.id}
      )
    `;
    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "ASSIGNMENT_CREATED",
      entityType: "ASSIGNMENT",
      entityId: id,
      newValue: { title: d.title, courseId: d.courseId, batchId: d.batchId || null, dueDate: d.dueDate },
    });
  });

  if (d.status === "PUBLISHED") {
    await emitModuleEventNotification({
      settingKey: "autoAssignment",
      category: "ASSIGNMENT",
      priority: "NORMAL",
      title: `New Assignment: ${d.title}`,
      body: `Due date: ${d.dueDate}. ${d.description.slice(0, 200)}`,
      linkPath: "/student/assignments",
      sourceType: "ASSIGNMENT",
      sourceId: id,
      senderUserId: auth.user.id,
      target: { courseId: d.courseId, batchId: d.batchId || null },
      dedupePrefix: `ASN:${id}`,
    });
  }

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
