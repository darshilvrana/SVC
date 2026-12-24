import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { updatePaymentSchema } from "@/lib/validation";

export async function PATCH(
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

  const parsed = updatePaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;

  try {
    runInTransaction((db) => {
      const existing = db
        .prepare("SELECT * FROM fee_payments WHERE id = ?")
        .get(id) as
        | {
            amount: number;
            description: string;
            payment_method: string;
            reference_no: string | null;
            status: string;
            paid_at: string;
          }
        | undefined;

      if (!existing) throw new Error("NOT_FOUND");

      db.prepare(
        `UPDATE fee_payments
         SET amount = ?, description = ?, payment_method = ?, reference_no = ?,
             status = ?, paid_at = ?, updated_by = ?, edit_reason = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        d.amount ?? existing.amount,
        d.description ?? existing.description,
        d.paymentMethod ?? existing.payment_method,
        d.referenceNo !== undefined ? (d.referenceNo || null) : existing.reference_no,
        d.status ?? existing.status,
        d.paidAt ?? existing.paid_at,
        auth.user.id,
        d.editReason,
        id
      );

      writeAuditLog(db, {
        actorUserId: auth.user.id,
        action: "PAYMENT_UPDATED",
        entityType: "FEE_PAYMENT",
        entityId: id,
        previousValue: {
          amount: existing.amount,
          status: existing.status,
          paymentMethod: existing.payment_method,
          description: existing.description,
          referenceNo: existing.reference_no,
        },
        newValue: {
          amount: d.amount ?? existing.amount,
          status: d.status ?? existing.status,
          paymentMethod: d.paymentMethod ?? existing.payment_method,
          description: d.description ?? existing.description,
          referenceNo: d.referenceNo !== undefined ? (d.referenceNo || null) : existing.reference_no,
          editReason: d.editReason,
        },
      });
    });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "notFound" }, { status: 404 });
    }
    return NextResponse.json({ error: "updateFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
