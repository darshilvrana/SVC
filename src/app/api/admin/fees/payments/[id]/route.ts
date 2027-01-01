import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { runInTransaction, toNumber } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { getAuthoritativeAccountBalance } from "@/lib/db/finance";
import { getInstallmentAccountState } from "@/lib/db/installment-fees";
import {
  validateInstallmentPayment,
  type FeePlanMode,
  type InstallmentNumber,
} from "@/lib/fees/installment-fees";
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
          payment_plan_type: FeePlanMode | null;
          installment_number: number | null;
        }[]
      >`
        SELECT fee_account_id, amount::text, description, payment_method, reference_no,
               status, paid_at, payment_plan_type, installment_number
        FROM fee_payments
        WHERE id = ${id}
        LIMIT 1
        FOR UPDATE
      `;

      const existing = rows[0];
      if (!existing) throw new Error("NOT_FOUND");

      const existingAmountP = toPaise(existing.amount);
      const existingIsoDate = new Date(existing.paid_at).toISOString();
      const normalizedNextRef =
        d.referenceNo !== undefined ? d.referenceNo.trim() || null : existing.reference_no;

      // Strict immutability on CONFIRMED payments (integer-paise comparison + all receipt fields)
      if (existing.status === "CONFIRMED") {
        const amountChanged = d.amount !== undefined && toPaise(d.amount) !== existingAmountP;
        const statusChanged = d.status !== undefined && d.status !== existing.status;
        const descChanged = d.description !== undefined && d.description !== existing.description;
        const methodChanged = d.paymentMethod !== undefined && d.paymentMethod !== existing.payment_method;
        const refChanged = d.referenceNo !== undefined && normalizedNextRef !== (existing.reference_no ?? null);
        const dateChanged =
          d.paidAt !== undefined &&
          new Date(d.paidAt).toISOString().slice(0, 10) !== existingIsoDate.slice(0, 10);
        const planChanged =
          d.paymentPlanType !== undefined && d.paymentPlanType !== existing.payment_plan_type;
        const instChanged =
          d.installmentNumber !== undefined &&
          (d.installmentNumber ?? null) !== (existing.installment_number ?? null);

        if (
          amountChanged ||
          statusChanged ||
          descChanged ||
          methodChanged ||
          refChanged ||
          dateChanged ||
          planChanged ||
          instChanged
        ) {
          throw new Error("CONFIRMED_PAYMENT_LOCKED");
        }
      }

      const nextStatus = d.status ?? existing.status;
      const nextAmount = d.amount ?? fromPaise(existingAmountP);
      const nextPaidAtIso = d.paidAt ? new Date(d.paidAt).toISOString() : existingIsoDate;
      if (Number.isNaN(Date.parse(nextPaidAtIso))) {
        throw new Error("INVALID_DATE");
      }

      // Lock fee_accounts row before balance/installment validation
      const accountRows = await tx<
        {
          id: string;
          fee_plan_mode: FeePlanMode | null;
          installment_total_amount: string | null;
          full_payment_discount_amount: string | null;
        }[]
      >`
        SELECT id, fee_plan_mode, installment_total_amount::text, full_payment_discount_amount::text
        FROM fee_accounts
        WHERE id = ${existing.fee_account_id}
        LIMIT 1
        FOR UPDATE
      `;
      const account = accountRows[0];
      if (!account) throw new Error("NOT_FOUND");

      // Prevent duplicate active reference_no on non-confirmed -> active transitions
      if (normalizedNextRef && (nextStatus === "PENDING" || nextStatus === "CONFIRMED")) {
        const dupRef = await tx<{ id: string }[]>`
          SELECT id FROM fee_payments
          WHERE LOWER(reference_no) = ${normalizedNextRef.toLowerCase()}
            AND status IN ('PENDING', 'CONFIRMED')
            AND id <> ${id}
          LIMIT 1
        `;
        if (dupRef.length > 0) throw new Error("DUPLICATE_REFERENCE");
      }

      const isInstallmentAccount = account.installment_total_amount !== null;
      const nextPlanType: FeePlanMode | null =
        d.paymentPlanType !== undefined ? d.paymentPlanType : existing.payment_plan_type;
      const nextInstallmentNumber: InstallmentNumber | null =
        nextPlanType === "FULL_PAYMENT"
          ? null
          : d.installmentNumber !== undefined
          ? d.installmentNumber === 1 || d.installmentNumber === 2
            ? d.installmentNumber
            : null
          : existing.installment_number === 1 || existing.installment_number === 2
          ? existing.installment_number
          : null;

      let prevRemainingBalance: number | null = null;
      let newRemainingBalance: number | null = null;

      // Enforce full installment/legacy balance rules when updating/confirming a non-confirmed payment
      if (existing.status !== "CONFIRMED" && (nextStatus === "CONFIRMED" || nextStatus === "PENDING")) {
        if (isInstallmentAccount) {
          if (!nextPlanType) {
            throw new Error("PAYMENT_PLAN_REQUIRED");
          }
          const currentState = await getInstallmentAccountState(tx, existing.fee_account_id);
          if (!currentState) {
            throw new Error("ACCOUNT_STATE_UNAVAILABLE");
          }
          prevRemainingBalance = currentState.remainingBalance;

          const check = validateInstallmentPayment(currentState, {
            amount: nextAmount,
            paymentPlanType: nextPlanType,
            installmentNumber: nextInstallmentNumber,
            status: nextStatus,
          });
          if (!check.ok) {
            validationMaxAllowed = check.maxAllowed;
            throw new Error(check.code);
          }

          if (nextStatus === "CONFIRMED") {
            const newTotalFees =
              nextPlanType === "FULL_PAYMENT"
                ? toNumber(account.full_payment_discount_amount)
                : toNumber(account.installment_total_amount);

            await tx`
              UPDATE fee_accounts
              SET fee_plan_mode = ${nextPlanType},
                  total_fees = ${newTotalFees},
                  updated_at = NOW()
              WHERE id = ${existing.fee_account_id}
            `;
          }
        } else {
          const bal = await getAuthoritativeAccountBalance(tx, existing.fee_account_id);
          prevRemainingBalance = bal.remainingBalance;
          const payablePaise = Math.max(0, toPaise(bal.assignedFees) + toPaise(bal.adjustmentsTotal));
          const paidNetPaise = Math.max(
            0,
            toPaise(bal.confirmedPaymentsTotal) - toPaise(bal.reversalsTotal)
          );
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
      }

      await tx`
        UPDATE fee_payments
        SET amount = ${nextAmount},
            description = ${d.description ?? existing.description},
            payment_method = ${d.paymentMethod ?? existing.payment_method},
            reference_no = ${normalizedNextRef},
            status = ${nextStatus},
            paid_at = ${nextPaidAtIso},
            payment_plan_type = ${nextPlanType},
            installment_number = ${nextInstallmentNumber},
            updated_by = ${auth.user.id},
            edit_reason = ${d.editReason},
            updated_at = NOW()
        WHERE id = ${id}
      `;

      // Sync existing payment_receipts balance snapshot if payment was updated to CONFIRMED
      if (existing.status !== "CONFIRMED" && nextStatus === "CONFIRMED") {
        if (isInstallmentAccount) {
          const nextState = await getInstallmentAccountState(tx, existing.fee_account_id);
          newRemainingBalance = nextState ? nextState.remainingBalance : 0;
        } else {
          const nextBal = await getAuthoritativeAccountBalance(tx, existing.fee_account_id);
          newRemainingBalance = nextBal.remainingBalance;
        }
        await tx`
          UPDATE payment_receipts
          SET previous_balance = COALESCE(${prevRemainingBalance}, previous_balance),
              remaining_balance = ${newRemainingBalance}
          WHERE payment_id = ${id}
        `;
      }

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "PAYMENT_UPDATED",
        entityType: "FEE_PAYMENT",
        entityId: id,
        previousValue: {
          amount: fromPaise(existingAmountP),
          status: existing.status,
          paymentMethod: existing.payment_method,
          description: existing.description,
          referenceNo: existing.reference_no,
          paymentPlanType: existing.payment_plan_type,
          installmentNumber: existing.installment_number,
        },
        newValue: {
          amount: nextAmount,
          status: nextStatus,
          paymentMethod: d.paymentMethod ?? existing.payment_method,
          description: d.description ?? existing.description,
          referenceNo: normalizedNextRef,
          paymentPlanType: nextPlanType,
          installmentNumber: nextInstallmentNumber,
          editReason: d.editReason,
        },
      });
    });
  } catch (err) {
    const pgCode =
      typeof err === "object" && err && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    const msg = err instanceof Error ? err.message : "";
    if (msg === "NOT_FOUND") {
      return NextResponse.json({ error: "notFound" }, { status: 404 });
    }
    if (msg === "INVALID_DATE") {
      return NextResponse.json({ error: "validationError" }, { status: 400 });
    }
    if (msg === "CONFIRMED_PAYMENT_LOCKED") {
      return NextResponse.json({ error: "useReversalForConfirmedPayment" }, { status: 409 });
    }
    if (msg === "PAYMENT_PLAN_REQUIRED") {
      return NextResponse.json({ error: "paymentPlanRequired" }, { status: 400 });
    }
    if (msg === "INSTALLMENT_NUMBER_REQUIRED") {
      return NextResponse.json({ error: "installmentNumberRequired" }, { status: 400 });
    }
    if (msg === "CONFLICTING_PAYMENT_PLAN") {
      return NextResponse.json({ error: "conflictingPaymentPlan" }, { status: 409 });
    }
    if (msg === "EXCEEDS_INSTALLMENT_BALANCE") {
      return NextResponse.json(
        { error: "exceedsInstallmentBalance", maxAllowed: validationMaxAllowed },
        { status: 409 }
      );
    }
    if (msg === "EXCEEDS_FULL_PAYMENT_BALANCE") {
      return NextResponse.json(
        { error: "exceedsFullPaymentBalance", maxAllowed: validationMaxAllowed },
        { status: 409 }
      );
    }
    if (msg === "TOTAL_FEES_NOT_SET") {
      return NextResponse.json({ error: "totalFeesNotSet" }, { status: 400 });
    }
    if (msg === "ACCOUNT_ALREADY_PAID") {
      return NextResponse.json({ error: "accountAlreadyPaid" }, { status: 409 });
    }
    if (msg === "EXCEEDS_TOTAL_BALANCE") {
      return NextResponse.json(
        { error: "exceedsTotalBalance", maxAllowed: validationMaxAllowed },
        { status: 409 }
      );
    }
    if (msg === "DUPLICATE_REFERENCE" || pgCode === "23505") {
      return NextResponse.json({ error: "duplicatePaymentOrReference" }, { status: 409 });
    }
    return NextResponse.json({ error: "updateFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
