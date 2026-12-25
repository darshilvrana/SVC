import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { getAuthoritativeAccountBalance } from "@/lib/db/finance";
import { createPaymentSchema } from "@/lib/validation";

function generateReceiptNumber(): string {
  const y = new Date().getUTCFullYear();
  return `SVC-RCP-${y}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let body: Record<string, unknown>;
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
  const idempotencyKey =
    (typeof body.idempotencyKey === "string" && body.idempotencyKey.trim()) ||
    request.headers.get("idempotency-key")?.trim() ||
    null;

  const paymentId = crypto.randomUUID();
  const receiptNumber = generateReceiptNumber();

  try {
    await runInTransaction(async (tx) => {
      const student = await tx`SELECT id FROM users WHERE id = ${d.studentUserId} AND role = 'STUDENT' LIMIT 1`;
      if (student.length === 0) throw new Error("NOT_FOUND");

      // Prevent duplicate active reference_no reuse even before DB index migration
      if (d.referenceNo && d.referenceNo.trim()) {
        const dupRef = await tx`
          SELECT id FROM fee_payments
          WHERE LOWER(reference_no) = ${d.referenceNo.trim().toLowerCase()}
            AND status IN ('PENDING', 'CONFIRMED')
          LIMIT 1
        `;
        if (dupRef.length > 0) throw new Error("DUPLICATE_REFERENCE");
      }

      const accounts = await tx<{ id: string }[]>`
        SELECT id FROM fee_accounts
        WHERE student_user_id = ${d.studentUserId} AND academic_year = ${d.academicYear}
        LIMIT 1
      `;

      let accountId = accounts[0]?.id;
      if (!accountId) {
        accountId = crypto.randomUUID();
        await tx`
          INSERT INTO fee_accounts (id, student_user_id, academic_year, total_fees)
          VALUES (${accountId}, ${d.studentUserId}, ${d.academicYear}, 0)
        `;
      }

      const prevBalance = await getAuthoritativeAccountBalance(tx, accountId);

      // Include idempotency_key when column exists (migration 0009)
      if (idempotencyKey) {
        await tx`
          INSERT INTO fee_payments (
            id, fee_account_id, amount, description, payment_method, reference_no, status, paid_at, recorded_by, idempotency_key
          ) VALUES (
            ${paymentId}, ${accountId}, ${d.amount}, ${d.description},
            ${d.paymentMethod}, ${d.referenceNo?.trim() || null}, ${d.status},
            ${d.paidAt || new Date().toISOString()}, ${auth.user.id}, ${idempotencyKey}
          )
        `;
      } else {
        await tx`
          INSERT INTO fee_payments (
            id, fee_account_id, amount, description, payment_method, reference_no, status, paid_at, recorded_by
          ) VALUES (
            ${paymentId}, ${accountId}, ${d.amount}, ${d.description},
            ${d.paymentMethod}, ${d.referenceNo?.trim() || null}, ${d.status},
            ${d.paidAt || new Date().toISOString()}, ${auth.user.id}
          )
        `;
      }

      const newBalance = await getAuthoritativeAccountBalance(tx, accountId);

      // Atomically create receipt record when payment_receipts table is present (migration 0008)
      try {
        await tx`
          INSERT INTO payment_receipts (
            id, payment_id, receipt_number, previous_balance, remaining_balance, issued_by
          ) VALUES (
            ${crypto.randomUUID()}, ${paymentId}, ${receiptNumber},
            ${prevBalance.remainingBalance}, ${newBalance.remainingBalance}, ${auth.user.id}
          )
        `;
      } catch {
        // Graceful fallback if migration 0008 is not yet applied
      }

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "PAYMENT_RECORDED",
        entityType: "FEE_PAYMENT",
        entityId: paymentId,
        newValue: {
          feeAccountId: accountId,
          amount: d.amount,
          status: d.status,
          paymentMethod: d.paymentMethod,
          description: d.description,
          referenceNo: d.referenceNo?.trim() || null,
          receiptNumber,
          previousBalance: prevBalance.remainingBalance,
          remainingBalance: newBalance.remainingBalance,
        },
      });
    });
  } catch (err) {
    const pgCode = typeof err === "object" && err && "code" in err ? String((err as { code?: unknown }).code) : "";
    const msg = err instanceof Error ? err.message : "";
    if (msg === "NOT_FOUND") {
      return NextResponse.json({ error: "notFound" }, { status: 404 });
    }
    if (msg === "DUPLICATE_REFERENCE" || pgCode === "23505") {
      return NextResponse.json({ error: "duplicatePaymentOrReference" }, { status: 409 });
    }
    return NextResponse.json({ error: "createFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id: paymentId, receiptNumber }, { status: 201 });
}
