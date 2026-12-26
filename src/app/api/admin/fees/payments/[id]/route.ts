import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { runInTransaction, toNumber } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { getAuthoritativeAccountBalance } from "@/lib/db/finance";
import { fromPaise, toPaise } from "@/lib/finance";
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
  let validationMaxAllowed = 0;

  try {
    await runInTransaction(async (tx) => {
      const rows = await tx<
        {
          fee_account_id: string;
          amount: string;
          description: string;
          payment_method: string;
          reference_no: string | null;
          status: string;
          paid_at: Date | string;
        }[]
      >`SELECT fee_account_id, amount::text, description, payment_method, reference_no, status, paid_at FROM fee_payments WHERE id = ${id} LIMIT 1 FOR UPDATE`;

      const existing = rows[0];
      if (!existing) throw new Error("NOT_FOUND");

      // Prevent silent in-place mutation of amount or status on CONFIRMED payments
      if (existing.status === "CONFIRMED") {
        const amountChanged = d.amount !== undefined && d.amount !== toNumber(existing.amount);
        const statusChanged = d.status !== undefined && d.status !== existing.status;
        if (amountChanged || statusChanged) {
          throw new Error("CONFIRMED_PAYMENT_LOCKED");
        }
      }

      const nextStatus = d.status ?? existing.status;
      const nextAmount = d.amount ?? toNumber(existing.amount);

      // Enforce total-fee cap when confirming or editing a non-confirmed payment upward
      if (existing.status !== "CONFIRMED" && (nextStatus === "CONFIRMED" || nextStatus === "PENDING")) {
        await tx`SELECT id FROM fee_accounts WHERE id = ${existing.fee_account_id} FOR UPDATE`;
        const bal = await getAuthoritativeAccountBalance(tx, existing.fee_account_id);
        const payablePaise = Math.max(0, toPaise(bal.assignedFees) + toPaise(bal.adjustmentsTotal));
        const paidNetPaise = Math.max(0, toPaise(bal.confirmedPaymentsTotal) - toPaise(bal.reversalsTotal));
        const remainingPaise = Math.max(0, payablePaise - paidNetPaise);

        if (payablePaise <= 0) {
          throw new Error("TOTAL_FEES_NOT_SET");
        }
        if (remainingPaise <= 0) {
          throw new Error("ACCOUNT_ALREADY_PAID");
        }
        if (toPaise(nextAmount) > remainingPaise) {
          validationMaxAllowed = fromPaise(remainingPaise);
          throw new Error("EXCEEDS_TOTAL_BALANCE");
        }
      }

      await tx`
        UPDATE fee_payments
        SET amount = ${d.amount ?? toNumber(existing.amount)},
            description = ${d.description ?? existing.description},
            payment_method = ${d.paymentMethod ?? existing.payment_method},
            reference_no = ${d.referenceNo !== undefined ? d.referenceNo || null : existing.reference_no},
            status = ${d.status ?? existing.status},
            paid_at = ${d.paidAt ?? new Date(existing.paid_at).toISOString()},
            updated_by = ${auth.user.id},
            edit_reason = ${d.editReason},
            updated_at = NOW()
        WHERE id = ${id}
      `;

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "PAYMENT_UPDATED",
        entityType: "FEE_PAYMENT",
        entityId: id,
        previousValue: {
          amount: toNumber(existing.amount),
          status: existing.status,
          paymentMethod: existing.payment_method,
          description: existing.description,
          referenceNo: existing.reference_no,
        },
        newValue: {
          amount: d.amount ?? toNumber(existing.amount),
          status: d.status ?? existing.status,
          paymentMethod: d.paymentMethod ?? existing.payment_method,
          description: d.description ?? existing.description,
          referenceNo: d.referenceNo !== undefined ? d.referenceNo || null : existing.reference_no,
          editReason: d.editReason,
        },
      });
    });
  } catch (err) {
    const pgCode =
      typeof err === "object" && err && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "notFound" }, { status: 404 });
    }
    if (err instanceof Error && err.message === "CONFIRMED_PAYMENT_LOCKED") {
      return NextResponse.json(
        { error: "useReversalForConfirmedPayment" },
        { status: 409 }
      );
    }
    if (err instanceof Error && err.message === "TOTAL_FEES_NOT_SET") {
      return NextResponse.json({ error: "totalFeesNotSet" }, { status: 400 });
    }
    if (err instanceof Error && err.message === "ACCOUNT_ALREADY_PAID") {
      return NextResponse.json({ error: "accountAlreadyPaid" }, { status: 409 });
    }
    if (err instanceof Error && err.message === "EXCEEDS_TOTAL_BALANCE") {
      return NextResponse.json(
        { error: "exceedsTotalBalance", maxAllowed: validationMaxAllowed },
        { status: 409 }
      );
    }
    if (pgCode === "23505") {
      return NextResponse.json({ error: "duplicatePaymentOrReference" }, { status: 409 });
    }
    return NextResponse.json({ error: "updateFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
