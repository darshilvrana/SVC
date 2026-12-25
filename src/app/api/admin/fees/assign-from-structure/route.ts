import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getSql, runInTransaction, toNumber } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { assignFeeFromStructureSchema } from "@/lib/validation-5c";

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = assignFeeFromStructureSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const d = parsed.data;
  const sql = getSql();

  const studentRows = await sql<{ course_id: string | null }[]>`
    SELECT sp.course_id
    FROM users u
    JOIN student_profiles sp ON sp.user_id = u.id
    WHERE u.id = ${d.studentUserId} AND u.role = 'STUDENT'
    LIMIT 1
  `;
  const courseId = studentRows[0]?.course_id;
  if (!courseId) {
    return NextResponse.json({ error: "studentCourseNotAssigned" }, { status: 400 });
  }

  // Strictly derive amount server-side from active fee_structures (NEVER trust client amount)
  const fsRows = await sql<{ id: string; amount: string }[]>`
    SELECT id, amount::text FROM fee_structures
    WHERE course_id = ${courseId}
      AND duration_months = ${d.durationMonths}
      AND academic_year = ${d.academicYear}
      AND COALESCE(stream_label, '') = ${d.streamLabel || ""}
      AND is_active = TRUE
    LIMIT 1
  `;
  const structure = fsRows[0];
  if (!structure) {
    return NextResponse.json({ error: "feeStructureNotConfigured" }, { status: 404 });
  }

  const assignedAmount = toNumber(structure.amount);
  try {
    await runInTransaction(async (tx) => {
      const existingAccount = await tx<{ id: string }[]>`
        SELECT id FROM fee_accounts
        WHERE student_user_id = ${d.studentUserId} AND academic_year = ${d.academicYear}
        LIMIT 1
      `;

      let accountId = existingAccount[0]?.id;
      if (accountId) {
        throw new Error("FEE_ACCOUNT_EXISTS");
      }

      accountId = crypto.randomUUID();
      await tx`
        INSERT INTO fee_accounts (id, student_user_id, academic_year, total_fees)
        VALUES (${accountId}, ${d.studentUserId}, ${d.academicYear}, ${assignedAmount})
      `;

      await tx`
        INSERT INTO fee_assignment_snapshots (
          id, fee_account_id, student_user_id, fee_structure_id, duration_months,
          assigned_amount, academic_year, source, assigned_by
        ) VALUES (
          ${crypto.randomUUID()}, ${accountId}, ${d.studentUserId}, ${structure.id},
          ${d.durationMonths}, ${assignedAmount}, ${d.academicYear}, 'STRUCTURE_AUTO', ${auth.user.id}
        )
      `;

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "FEE_AUTO_ASSIGNED",
        entityType: "FEE_ACCOUNT",
        entityId: accountId,
        newValue: {
          studentUserId: d.studentUserId,
          feeStructureId: structure.id,
          durationMonths: d.durationMonths,
          assignedAmount,
        },
      });
    });
  } catch (err) {
    if (err instanceof Error && err.message === "FEE_ACCOUNT_EXISTS") {
      return NextResponse.json({ error: "feeAccountAlreadyExists" }, { status: 409 });
    }
    return NextResponse.json({ error: "assignFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, assignedAmount }, { status: 201 });
}
