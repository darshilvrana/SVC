import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getSql, runInTransaction, toNumber } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { computeFeeSummary } from "@/lib/db/queries";
import {
  computeInstallmentAccountState,
  type AcademicCategory,
  type FeePlanMode,
  type InstallmentNumber,
} from "@/lib/fees/installment-fees";
import { computeLedgerBalance, fromPaise, toPaise } from "@/lib/finance";
import { setTotalFeesSchema } from "@/lib/validation";

export async function GET(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const statusFilter = (searchParams.get("status") ?? "").trim().toUpperCase();
  const categoryFilter = (searchParams.get("academicCategory") ?? "").trim().toUpperCase();
  const classFilter = (searchParams.get("classLabel") ?? "").trim();
  const yearFilter = (searchParams.get("academicYear") ?? "").trim();

  const sql = getSql();
  const [rows, allConfirmedPayments, payments, auditLogs] = await Promise.all([
    sql<
      {
        student_user_id: string;
        full_name: string;
        account_status: string;
        student_code: string;
        academic_year: string;
        course_name: string | null;
        batch_name: string | null;
        branch: string | null;
        academic_category: AcademicCategory | null;
        class_label: string | null;
        fee_account_id: string | null;
        total_fees: string;
        fee_plan_mode: FeePlanMode | null;
        first_installment_amount: string | null;
        second_installment_amount: string | null;
        installment_total_amount: string | null;
        full_payment_discount_amount: string | null;
        fee_snapshot_locked: boolean | null;
        paid_fees: string;
        adjustments_total: string;
        reversals_total: string;
      }[]
    >`
      SELECT
        u.id AS student_user_id, u.full_name, u.status AS account_status,
        sp.student_code, sp.academic_year,
        c.name_en AS course_name, b.name AS batch_name,
        COALESCE(fa.branch, sp.branch) AS branch,
        COALESCE(fa.academic_category, sp.academic_category) AS academic_category,
        COALESCE(fa.class_label, sp.class_label) AS class_label,
        fa.id AS fee_account_id,
        COALESCE(fa.total_fees, 0)::text AS total_fees,
        fa.fee_plan_mode,
        fa.first_installment_amount::text,
        fa.second_installment_amount::text,
        fa.installment_total_amount::text,
        fa.full_payment_discount_amount::text,
        fa.fee_snapshot_locked,
        COALESCE((
          SELECT SUM(fp.amount) FROM fee_payments fp
          WHERE fp.fee_account_id = fa.id AND fp.status = 'CONFIRMED'
        ), 0)::text AS paid_fees,
        COALESCE((
          SELECT SUM(adj.amount) FROM fee_adjustments adj
          WHERE adj.fee_account_id = fa.id
        ), 0)::text AS adjustments_total,
        COALESCE((
          SELECT SUM(pr.reversal_amount)
          FROM payment_reversals pr
          JOIN fee_payments fp ON fp.id = pr.payment_id
          WHERE fp.fee_account_id = fa.id
        ), 0)::text AS reversals_total
      FROM users u
      JOIN student_profiles sp ON sp.user_id = u.id
      LEFT JOIN courses c ON c.id = sp.course_id
      LEFT JOIN batches b ON b.id = sp.batch_id
      LEFT JOIN fee_accounts fa ON fa.student_user_id = u.id AND fa.academic_year = sp.academic_year
      WHERE u.role = 'STUDENT'
      ORDER BY u.full_name ASC
    `,
    sql<
      {
        id: string;
        fee_account_id: string;
        amount: string;
        status: string;
        payment_plan_type: FeePlanMode | null;
        installment_number: number | null;
        reversed_amount: string;
      }[]
    >`
      SELECT fp.id, fp.fee_account_id, fp.amount::text, fp.status,
             fp.payment_plan_type, fp.installment_number,
             COALESCE((
               SELECT SUM(pr.reversal_amount) FROM payment_reversals pr WHERE pr.payment_id = fp.id
             ), 0)::text AS reversed_amount
      FROM fee_payments fp
      WHERE fp.status = 'CONFIRMED'
    `,
    sql`
      SELECT fp.id, fp.fee_account_id, fp.amount::text, fp.description, fp.payment_method,
             fp.reference_no, fp.status, fp.paid_at, fp.edit_reason, fp.updated_at,
             fp.payment_plan_type, fp.installment_number,
             COALESCE((
               SELECT SUM(pr.reversal_amount) FROM payment_reversals pr WHERE pr.payment_id = fp.id
             ), 0)::text AS reversed_amount,
             fa.student_user_id, u.full_name AS student_name, sp.student_code,
             adm.full_name AS recorded_by_name
      FROM fee_payments fp
      JOIN fee_accounts fa ON fa.id = fp.fee_account_id
      JOIN users u ON u.id = fa.student_user_id
      LEFT JOIN student_profiles sp ON sp.user_id = u.id
      LEFT JOIN users adm ON adm.id = fp.recorded_by
      ORDER BY fp.paid_at DESC, fp.created_at DESC
      LIMIT 60
    `,
    sql`
      SELECT a.id, a.action, a.entity_type, a.entity_id, a.previous_value, a.new_value, a.created_at,
             u.full_name AS actor_name
      FROM audit_logs a
      LEFT JOIN users u ON u.id = a.actor_user_id
      WHERE a.entity_type IN ('FEE_ACCOUNT', 'FEE_PAYMENT')
      ORDER BY a.created_at DESC
      LIMIT 40
    `,
  ]);

  type ConfirmedFeePaymentRow = {
    id: string;
    fee_account_id: string;
    amount: string;
    status: string;
    payment_plan_type: FeePlanMode | null;
    installment_number: number | null;
    reversed_amount: string;
  };
  const paymentsByAccount = new Map<string, ConfirmedFeePaymentRow[]>();
  for (const p of allConfirmedPayments) {
    const arr = paymentsByAccount.get(p.fee_account_id);
    if (arr) arr.push(p);
    else paymentsByAccount.set(p.fee_account_id, [p]);
  }

  let expectedPaise = 0;
  let collectedPaise = 0;
  let outstandingPaise = 0;

  const yearSet = new Set<string>();
  const classSet = new Set<string>();

  const accounts = rows
    .map((r) => {
      if (r.academic_year) yearSet.add(r.academic_year);
      if (r.class_label) classSet.add(r.class_label);

      const isInstallmentAccount =
        r.fee_account_id !== null &&
        r.installment_total_amount !== null &&
        r.first_installment_amount !== null &&
        r.second_installment_amount !== null &&
        r.full_payment_discount_amount !== null;

      let summary;
      if (isInstallmentAccount) {
        const instState = computeInstallmentAccountState(
          {
            branch: r.branch,
            academicCategory: r.academic_category,
            classLabel: r.class_label,
            feePlanMode: r.fee_plan_mode,
            firstInstallmentAmount: toNumber(r.first_installment_amount),
            secondInstallmentAmount: toNumber(r.second_installment_amount),
            installmentTotalAmount: toNumber(r.installment_total_amount),
            fullPaymentDiscountAmount: toNumber(r.full_payment_discount_amount),
          },
          (paymentsByAccount.get(r.fee_account_id!) ?? []).map((p) => ({
            id: p.id,
            amount: p.amount,
            status: p.status,
            paymentPlanType: p.payment_plan_type,
            installmentNumber: (p.installment_number === 1 || p.installment_number === 2
              ? p.installment_number
              : null) as InstallmentNumber | null,
            reversedAmount: p.reversed_amount,
          })),
          toNumber(r.adjustments_total)
        );
        summary = {
          totalFees: instState.totalPayable,
          paidFees: instState.totalPaid,
          remainingFees: instState.remainingBalance,
          overpaidAmount: instState.overpaidAmount,
          status: instState.status,
          progressPercent: instState.progressPercent,
          branch: instState.branch,
          academicCategory: instState.academicCategory,
          classLabel: instState.classLabel,
          feePlanMode: instState.effectivePlanMode,
          firstInstallmentAmount: instState.firstInstallmentAmount,
          secondInstallmentAmount: instState.secondInstallmentAmount,
          installmentTotalAmount: instState.installmentTotalAmount,
          fullPaymentDiscountAmount: instState.fullPaymentDiscountAmount,
          installmentState: instState,
        };
      } else {
        const bal = computeLedgerBalance({
          assignedFees: toNumber(r.total_fees),
          adjustmentsTotal: toNumber(r.adjustments_total),
          confirmedPaymentsTotal: toNumber(r.paid_fees),
          reversalsTotal: toNumber(r.reversals_total),
        });
        const netPaid = fromPaise(Math.max(0, toPaise(bal.confirmedPaymentsTotal) - toPaise(bal.reversalsTotal)));
        const netAssigned = fromPaise(Math.max(0, toPaise(bal.assignedFees) + toPaise(bal.adjustmentsTotal)));
        const legacySummary = computeFeeSummary(netAssigned, netPaid);
        summary = {
          ...legacySummary,
          branch: r.branch,
          academicCategory: r.academic_category,
          classLabel: r.class_label,
          feePlanMode: r.fee_plan_mode,
          installmentState: null,
        };
      }

      expectedPaise += toPaise(summary.totalFees);
      collectedPaise += toPaise(summary.paidFees);
      outstandingPaise += toPaise(summary.remainingFees);

      return {
        studentUserId: r.student_user_id,
        studentCode: r.student_code,
        fullName: r.full_name,
        courseName: r.course_name,
        batchName: r.batch_name,
        branch: r.branch,
        academicCategory: r.academic_category,
        classLabel: r.class_label,
        academicYear: r.academic_year,
        feeAccountId: r.fee_account_id,
        feeSnapshotLocked: Boolean(r.fee_snapshot_locked),
        summary,
      };
    })
    .filter((item) => {
      if (
        q &&
        !item.fullName.toLowerCase().includes(q) &&
        !item.studentCode.toLowerCase().includes(q) &&
        !(item.classLabel ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      if (categoryFilter && categoryFilter !== "ALL" && item.academicCategory !== categoryFilter) {
        return false;
      }
      if (classFilter && classFilter !== "ALL" && item.classLabel !== classFilter) {
        return false;
      }
      if (yearFilter && yearFilter !== "ALL" && item.academicYear !== yearFilter) {
        return false;
      }
      if (statusFilter && statusFilter !== "ALL") {
        if (statusFilter === "PARTIAL" || statusFilter === "PARTIALLY_PAID") {
          return item.summary.status === "PARTIAL" || item.summary.status === "PARTIALLY_PAID";
        }
        return item.summary.status === statusFilter;
      }
      return true;
    });

  return NextResponse.json({
    totals: {
      expected: fromPaise(expectedPaise),
      collected: fromPaise(collectedPaise),
      outstanding: fromPaise(outstandingPaise),
    },
    filterOptions: {
      academicYears: Array.from(yearSet).sort().reverse(),
      classLabels: Array.from(classSet),
    },
    accounts,
    payments: payments.map((p) => ({
      ...p,
      amount: toNumber(p.amount),
      reversed_amount: toNumber(p.reversed_amount),
      paid_at: new Date(p.paid_at as string | Date).toISOString(),
      updated_at: new Date(p.updated_at as string | Date).toISOString(),
    })),
    auditLogs: auditLogs.map((a) => ({
      ...a,
      created_at: new Date(a.created_at as string | Date).toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = setTotalFeesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  let accountId = "";
  let minAllowedTotal = 0;

  try {
    await runInTransaction(async (tx) => {
      const student = await tx`SELECT id FROM users WHERE id = ${d.studentUserId} AND role = 'STUDENT' LIMIT 1`;
      if (student.length === 0) throw new Error("NOT_FOUND");

      const existingRows = await tx<
        { id: string; total_fees: string; fee_snapshot_locked: boolean | null }[]
      >`
        SELECT id, total_fees::text, fee_snapshot_locked FROM fee_accounts
        WHERE student_user_id = ${d.studentUserId} AND academic_year = ${d.academicYear}
        LIMIT 1
        FOR UPDATE
      `;
      const existing = existingRows[0];

      if (existing) {
        if (existing.fee_snapshot_locked && (!d.reason || d.reason.trim().length < 3)) {
          throw new Error("LOCKED_SNAPSHOT_REQUIRES_REASON");
        }
        // Prevent lowering total_fees below net confirmed payments already collected
        const [paidRow, revRow] = await Promise.all([
          tx<{ paid: string }[]>`
            SELECT COALESCE(SUM(amount), 0)::text AS paid
            FROM fee_payments
            WHERE fee_account_id = ${existing.id} AND status = 'CONFIRMED'
          `,
          tx<{ rev: string }[]>`
            SELECT COALESCE(SUM(pr.reversal_amount), 0)::text AS rev
            FROM payment_reversals pr
            JOIN fee_payments fp ON fp.id = pr.payment_id
            WHERE fp.fee_account_id = ${existing.id}
          `,
        ]);
        const netPaidPaise = Math.max(
          0,
          toPaise(paidRow[0]?.paid ?? 0) - toPaise(revRow[0]?.rev ?? 0)
        );
        if (toPaise(d.totalFees) < netPaidPaise) {
          minAllowedTotal = fromPaise(netPaidPaise);
          throw new Error("TOTAL_BELOW_PAID");
        }
        accountId = existing.id;
        await tx`
          UPDATE fee_accounts SET total_fees = ${d.totalFees}, updated_at = NOW() WHERE id = ${existing.id}
        `;
        await writeAuditLog(tx, {
          actorUserId: auth.user.id,
          action: "FEE_TOTAL_UPDATED",
          entityType: "FEE_ACCOUNT",
          entityId: existing.id,
          previousValue: { totalFees: toNumber(existing.total_fees) },
          newValue: { totalFees: d.totalFees, reason: d.reason || null },
        });
      } else {
        accountId = crypto.randomUUID();
        await tx`
          INSERT INTO fee_accounts (id, student_user_id, academic_year, total_fees)
          VALUES (${accountId}, ${d.studentUserId}, ${d.academicYear}, ${d.totalFees})
        `;
        await writeAuditLog(tx, {
          actorUserId: auth.user.id,
          action: "FEE_TOTAL_SET",
          entityType: "FEE_ACCOUNT",
          entityId: accountId,
          newValue: { studentUserId: d.studentUserId, totalFees: d.totalFees, reason: d.reason || null },
        });
      }
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "NOT_FOUND") {
      return NextResponse.json({ error: "notFound" }, { status: 404 });
    }
    if (msg === "LOCKED_SNAPSHOT_REQUIRES_REASON") {
      return NextResponse.json({ error: "lockedSnapshotRequiresReason" }, { status: 409 });
    }
    if (msg === "TOTAL_BELOW_PAID") {
      return NextResponse.json(
        { error: "totalBelowPaidAmount", minAllowed: minAllowedTotal },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "updateFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, feeAccountId: accountId });
}
