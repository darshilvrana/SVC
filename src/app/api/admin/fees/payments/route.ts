import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { createPaymentSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = createPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const paymentId = crypto.randomUUID();

  try {
    runInTransaction((db) => {
      const student = db
        .prepare("SELECT id FROM users WHERE id = ? AND role = 'STUDENT'")
        .get(d.studentUserId);
      if (!student) throw new Error("NOT_FOUND");

      let account = db
        .prepare(
          `SELECT id FROM fee_accounts
           WHERE student_user_id = ? AND academic_year = ?`
        )
        .get(d.studentUserId, d.academicYear) as { id: string } | undefined;

      if (!account) {
        const newAccountId = crypto.randomUUID();
        db.prepare(
          `INSERT INTO fee_accounts (id, student_user_id, academic_year, total_fees)
           VALUES (?, ?, ?, 0)`
        ).run(newAccountId, d.studentUserId, d.academicYear);
        account = { id: newAccountId };
      }

      db.prepare(
        `INSERT INTO fee_payments (
          id, fee_account_id, amount, description, payment_method, reference_no, status, paid_at, recorded_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        paymentId,
        account.id,
        d.amount,
        d.description,
        d.paymentMethod,
        d.referenceNo || null,
        d.status,
        d.paidAt || new Date().toISOString(),
        auth.user.id
      );

      writeAuditLog(db, {
        actorUserId: auth.user.id,
        action: "PAYMENT_RECORDED",
        entityType: "FEE_PAYMENT",
        entityId: paymentId,
        newValue: {
          feeAccountId: account.id,
          amount: d.amount,
          status: d.status,
          paymentMethod: d.paymentMethod,
          description: d.description,
          referenceNo: d.referenceNo || null,
        },
      });
    });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "notFound" }, { status: 404 });
    }
    return NextResponse.json({ error: "createFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id: paymentId }, { status: 201 });
}
