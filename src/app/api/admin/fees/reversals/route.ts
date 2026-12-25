import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { toPaise } from "@/lib/finance";
import { paymentReversalSchema } from "@/lib/validation-5c";

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = paymentReversalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const d = parsed.data;
  const reversalPaise = toPaise(d.reversalAmount);
  if (reversalPaise <= 0) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const reversalId = crypto.randomUUID();
  try {
    await runInTransaction(async (tx) => {
      // Lock the payment row to prevent concurrent double-reversals exceeding the payment amount
      const payRows = await tx<{ id: string; amount: string; status: string }[]>`
        SELECT id, amount::text, status
        FROM fee_payments
        WHERE id = ${d.paymentId}
        FOR UPDATE
      `;
      const pay = payRows[0];
      if (!pay) throw new Error("NOT_FOUND");
      if (pay.status !== "CONFIRMED") throw new Error("PAYMENT_NOT_CONFIRMED");

      const alreadyReversed = await tx<{ total: string }[]>`
        SELECT COALESCE(SUM(reversal_amount), 0)::text AS total
        FROM payment_reversals
        WHERE payment_id = ${d.paymentId}
      `;
      const maxReversiblePaise = toPaise(pay.amount) - toPaise(alreadyReversed[0]?.total ?? 0);
      if (reversalPaise > maxReversiblePaise) {
        throw new Error("EXCEEDS_REVERSIBLE");
      }

      await tx`
        INSERT INTO payment_reversals (id, payment_id, reversal_amount, reason, authorized_by)
        VALUES (${reversalId}, ${d.paymentId}, ${d.reversalAmount}, ${d.reason}, ${auth.user.id})
      `;
      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "PAYMENT_REVERSED",
        entityType: "FEE_PAYMENT",
        entityId: d.paymentId,
        newValue: { reversalId, reversalAmount: d.reversalAmount, reason: d.reason },
      });
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "NOT_FOUND") {
      return NextResponse.json({ error: "notFound" }, { status: 404 });
    }
    if (msg === "PAYMENT_NOT_CONFIRMED") {
      return NextResponse.json({ error: "onlyConfirmedPaymentsCanBeReversed" }, { status: 409 });
    }
    if (msg === "EXCEEDS_REVERSIBLE") {
      return NextResponse.json({ error: "exceedsReversibleAmount" }, { status: 400 });
    }
    return NextResponse.json({ error: "reversalFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id: reversalId }, { status: 201 });
}
