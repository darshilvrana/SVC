import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { getSql, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { isParentLinkedToStudent, listLeaveRequestsForUser } from "@/lib/db/stage3";
import { createLeaveRequestSchema } from "@/lib/validation";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const items = await listLeaveRequestsForUser(auth.user);
  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  if (auth.user.role !== "STUDENT" && auth.user.role !== "PARENT") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = createLeaveRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  let targetStudentId = auth.user.id;
  if (auth.user.role === "PARENT") {
    if (!d.studentUserId) {
      return NextResponse.json({ error: "studentRequired" }, { status: 400 });
    }
    const linked = await isParentLinkedToStudent(auth.user.id, d.studentUserId, true);
    if (!linked) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
    targetStudentId = d.studentUserId;
  }

  const sql = getSql();
  const overlapping = await sql<{ id: string }[]>`
    SELECT id FROM leave_requests
    WHERE student_user_id = ${targetStudentId}
      AND status IN ('PENDING', 'APPROVED')
      AND start_date <= ${d.endDate}::date
      AND end_date >= ${d.startDate}::date
    LIMIT 1
  `;
  if (overlapping.length > 0) {
    return NextResponse.json({ error: "overlappingLeave" }, { status: 409 });
  }

  const id = crypto.randomUUID();
  await runInTransaction(async (tx) => {
    await tx`
      INSERT INTO leave_requests (
        id, student_user_id, submitted_by, start_date, end_date, reason, supporting_document_id, status
      ) VALUES (
        ${id}, ${targetStudentId}, ${auth.user.id},
        ${d.startDate}::date, ${d.endDate}::date, ${d.reason},
        ${d.supportingDocumentId || null}, 'PENDING'
      )
    `;
    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "LEAVE_REQUEST_SUBMITTED",
      entityType: "LEAVE_REQUEST",
      entityId: id,
      newValue: { studentUserId: targetStudentId, startDate: d.startDate, endDate: d.endDate },
    });
  });

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
