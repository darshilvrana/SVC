import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getSql, runInTransaction, toNumber } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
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
  const sql = getSql();
  const payRows = await sql<{ id: string; amount: string; status: string }[]>`
    SELECT id, amount::text, status FROM fee_payments WHERE id = ${d.paymentId} LIMIT 1
  `;
  const pay = payRows[0];
  if (!pay) return NextResponse.json({ error: "notFound" }, { status: 404 });

  const alreadyReversed = await sql<{ total: string }[]>`
    SELECT COALESCE(SUM(reversal_amount), 0)::text AS total
    FROM payment_reversals WHERE payment_id = ${d.paymentId}
  `;
  const maxReversible = toNumber(pay.amount) - toNumber(alreadyReversed[0]?.total ?? 0);
  if (d.reversalAmount > maxReversible) {
    return NextResponse.json({ error: "exceedsReversibleAmount" }, { status: 400 });
  }

  const reversalId = crypto.randomUUID();
  await runInTransaction(async (tx) => {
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

  return NextResponse.json({ ok: true, id: reversalId }, { status: 201 });
}
