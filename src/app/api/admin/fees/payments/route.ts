import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { runInTransaction, toNumber } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { getAuthoritativeAccountBalance } from "@/lib/db/finance";
import { getInstallmentAccountState } from "@/lib/db/installment-fees";
import { emitModuleEventNotification } from "@/lib/db/notifications";
import { fromPaise, toPaise } from "@/lib/finance";
import {
  validateInstallmentPayment,
  type FeePlanMode,
  type InstallmentNumber,
} from "@/lib/fees/installment-fees";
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
  let validationMaxAllowed = 0;

  try {
    await runInTransaction(async (tx) => {
      const student = await tx`SELECT id FROM users WHERE id = ${d.studentUserId} AND role = 'STUDENT' LIMIT 1`;
      if (student.length === 0) throw new Error("NOT_FOUND");

      // Prevent duplicate active reference_no reuse
      if (d.referenceNo && d.referenceNo.trim()) {
        const dupRef = await tx`
          SELECT id FROM fee_payments
          WHERE LOWER(reference_no) = ${d.referenceNo.trim().toLowerCase()}
            AND status IN ('PENDING', 'CONFIRMED')
          LIMIT 1
        `;
        if (dupRef.length > 0) throw new Error("DUPLICATE_REFERENCE");
      }

      // Lock the student's fee account row to prevent concurrent over-collection
      const accounts = await tx<
        {
          id: string;
          fee_plan_mode: FeePlanMode | null;
          installment_total_amount: string | null;
          full_payment_discount_amount: string | null;
        }[]
      >`
        SELECT id, fee_plan_mode, installment_total_amount::text, full_payment_discount_amount::text
        FROM fee_accounts
        WHERE student_user_id = ${d.studentUserId} AND academic_year = ${d.academicYear}
        LIMIT 1
        FOR UPDATE
      `;

      let accountId = accounts[0]?.id;
      const existingAccount = accounts[0];
      if (!accountId) {
        accountId = crypto.randomUUID();
        await tx`
          INSERT INTO fee_accounts (id, student_user_id, academic_year, total_fees)
          VALUES (${accountId}, ${d.studentUserId}, ${d.academicYear}, 0)
        `;
      }

      const isInstallmentAccount = Boolean(
        existingAccount && existingAccount.installment_total_amount !== null
      );

      let resolvedPlanType: FeePlanMode | null = d.paymentPlanType ?? null;
      let resolvedInstallmentNumber: InstallmentNumber | null =
        d.installmentNumber === 1 || d.installmentNumber === 2 ? d.installmentNumber : null;

      let prevRemainingBalance = 0;

      if (isInstallmentAccount && existingAccount) {
        if (!resolvedPlanType) {
          throw new Error("PAYMENT_PLAN_REQUIRED");
        }
        if (resolvedPlanType === "FULL_PAYMENT") {
          resolvedInstallmentNumber = null;
        }

        const currentState = await getInstallmentAccountState(tx, accountId);
        if (!currentState) {
          throw new Error("ACCOUNT_STATE_UNAVAILABLE");
        }
        prevRemainingBalance = currentState.remainingBalance;

        const check = validateInstallmentPayment(currentState, {
          amount: d.amount,
          paymentPlanType: resolvedPlanType,
          installmentNumber: resolvedInstallmentNumber,
          status: d.status,
        });
        if (!check.ok) {
          validationMaxAllowed = check.maxAllowed;
          throw new Error(check.code);
        }

        // Persist the selected plan mode on the account once confirmed payment is recorded
        if (d.status === "CONFIRMED") {
          const newTotalFees =
            resolvedPlanType === "FULL_PAYMENT"
              ? toNumber(existingAccount.full_payment_discount_amount)
              : toNumber(existingAccount.installment_total_amount);

          await tx`
            UPDATE fee_accounts
            SET fee_plan_mode = ${resolvedPlanType},
                total_fees = ${newTotalFees},
                updated_at = NOW()
            WHERE id = ${accountId}
          `;
        }
      } else {
        const prevBalance = await getAuthoritativeAccountBalance(tx, accountId);
        prevRemainingBalance = prevBalance.remainingBalance;

        // Enforce strict total-fee cap for legacy (non-installment) accounts too
        if (d.status === "CONFIRMED" || d.status === "PENDING") {
          const payablePaise = Math.max(
            0,
            toPaise(prevBalance.assignedFees) + toPaise(prevBalance.adjustmentsTotal)
          );
          const paidNetPaise = Math.max(
            0,
            toPaise(prevBalance.confirmedPaymentsTotal) - toPaise(prevBalance.reversalsTotal)
          );
          const remainingPaise = Math.max(0, payablePaise - paidNetPaise);

          if (payablePaise <= 0) {
            throw new Error("TOTAL_FEES_NOT_SET");
          }
          if (remainingPaise <= 0) {
            throw new Error("ACCOUNT_ALREADY_PAID");
          }
          if (toPaise(d.amount) > remainingPaise) {
            validationMaxAllowed = fromPaise(remainingPaise);
            throw new Error("EXCEEDS_TOTAL_BALANCE");
          }
        }
      }

      // Always insert payment + receipt atomically; any failure rolls back the transaction.
      await tx`
        INSERT INTO fee_payments (
          id, fee_account_id, amount, description, payment_method, reference_no,
          status, paid_at, recorded_by, idempotency_key,
          payment_plan_type, installment_number
        ) VALUES (
          ${paymentId}, ${accountId}, ${d.amount}, ${d.description},
          ${d.paymentMethod}, ${d.referenceNo?.trim() || null}, ${d.status},
          ${d.paidAt || new Date().toISOString()}, ${auth.user.id}, ${idempotencyKey},
          ${resolvedPlanType}, ${resolvedInstallmentNumber}
        )
      `;

      let newRemainingBalance = 0;
      if (isInstallmentAccount) {
        const nextState = await getInstallmentAccountState(tx, accountId);
        newRemainingBalance = nextState ? nextState.remainingBalance : 0;
      } else {
        const newBalance = await getAuthoritativeAccountBalance(tx, accountId);
        newRemainingBalance = newBalance.remainingBalance;
      }

      await tx`
        INSERT INTO payment_receipts (
          id, payment_id, receipt_number, previous_balance, remaining_balance, issued_by
        ) VALUES (
          ${crypto.randomUUID()}, ${paymentId}, ${receiptNumber},
          ${prevRemainingBalance}, ${newRemainingBalance}, ${auth.user.id}
        )
      `;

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
          paymentPlanType: resolvedPlanType,
          installmentNumber: resolvedInstallmentNumber,
          description: d.description,
          referenceNo: d.referenceNo?.trim() || null,
          receiptNumber,
          previousBalance: prevRemainingBalance,
          remainingBalance: newRemainingBalance,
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
    if (msg === "DUPLICATE_REFERENCE" || pgCode === "23505") {
      return NextResponse.json({ error: "duplicatePaymentOrReference" }, { status: 409 });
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
    if (msg === "EXCEEDS_TOTAL_BALANCE") {
      return NextResponse.json(
        { error: "exceedsTotalBalance", maxAllowed: validationMaxAllowed },
        { status: 409 }
      );
    }
    if (msg === "TOTAL_FEES_NOT_SET") {
      return NextResponse.json({ error: "totalFeesNotSet" }, { status: 400 });
    }
    if (msg === "ACCOUNT_ALREADY_PAID") {
      return NextResponse.json({ error: "accountAlreadyPaid" }, { status: 409 });
    }
    return NextResponse.json({ error: "createFailed" }, { status: 500 });
  }

  if (d.status === "CONFIRMED") {
    await emitModuleEventNotification({
      settingKey: "autoPayment",
      parentSettingKey: "notifyParentsOnPayment",
      category: "PAYMENT",
      priority: "NORMAL",
      title: `Payment Received — Rs. ${d.amount}`,
      body: `Receipt No.: ${receiptNumber}. ${d.description}`,
      linkPath: `/receipts/${paymentId}`,
      sourceType: "PAYMENT",
      sourceId: paymentId,
      senderUserId: auth.user.id,
      target: { studentUserIds: [d.studentUserId] },
      dedupePrefix: `PAY:${paymentId}`,
    });
  }

  return NextResponse.json({ ok: true, id: paymentId, receiptNumber }, { status: 201 });
}
