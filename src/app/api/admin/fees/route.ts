import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getDb, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { computeFeeSummary } from "@/lib/db/queries";
import { setTotalFeesSchema } from "@/lib/validation";

export async function GET(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const statusFilter = (searchParams.get("status") ?? "").trim().toUpperCase();

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT
        u.id as student_user_id, u.full_name, u.status as account_status,
        sp.student_code, sp.academic_year,
        c.name_en as course_name, b.name as batch_name,
        fa.id as fee_account_id, COALESCE(fa.total_fees, 0) as total_fees,
        COALESCE((
          SELECT SUM(fp.amount) FROM fee_payments fp
          WHERE fp.fee_account_id = fa.id AND fp.status = 'CONFIRMED'
        ), 0) as paid_fees
       FROM users u
       JOIN student_profiles sp ON sp.user_id = u.id
       LEFT JOIN courses c ON c.id = sp.course_id
       LEFT JOIN batches b ON b.id = sp.batch_id
       LEFT JOIN fee_accounts fa ON fa.student_user_id = u.id AND fa.academic_year = sp.academic_year
       WHERE u.role = 'STUDENT'
       ORDER BY u.full_name ASC`
    )
    .all() as {
    student_user_id: string;
    full_name: string;
    account_status: string;
    student_code: string;
    academic_year: string;
    course_name: string | null;
    batch_name: string | null;
    fee_account_id: string | null;
    total_fees: number;
    paid_fees: number;
  }[];

  let totalExpected = 0;
  let totalCollected = 0;
  let totalOutstanding = 0;

  const accounts = rows
    .map((r) => {
      const summary = computeFeeSummary(r.total_fees, r.paid_fees);
      totalExpected += summary.totalFees;
      totalCollected += summary.paidFees;
      totalOutstanding += summary.remainingFees;
      return {
        studentUserId: r.student_user_id,
        studentCode: r.student_code,
        fullName: r.full_name,
        courseName: r.course_name,
        batchName: r.batch_name,
        academicYear: r.academic_year,
        feeAccountId: r.fee_account_id,
        summary,
      };
    })
    .filter((item) => {
      if (
        q &&
        !item.fullName.toLowerCase().includes(q) &&
        !item.studentCode.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (statusFilter && statusFilter !== "ALL" && item.summary.status !== statusFilter) {
        return false;
      }
      return true;
    });

  const payments = db
    .prepare(
      `SELECT fp.id, fp.fee_account_id, fp.amount, fp.description, fp.payment_method,
              fp.reference_no, fp.status, fp.paid_at, fp.edit_reason, fp.updated_at,
              fa.student_user_id, u.full_name as student_name, sp.student_code,
              adm.full_name as recorded_by_name
       FROM fee_payments fp
       JOIN fee_accounts fa ON fa.id = fp.fee_account_id
       JOIN users u ON u.id = fa.student_user_id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       LEFT JOIN users adm ON adm.id = fp.recorded_by
       ORDER BY fp.paid_at DESC, fp.created_at DESC
       LIMIT 50`
    )
    .all();

  const auditLogs = db
    .prepare(
      `SELECT a.id, a.action, a.entity_type, a.entity_id, a.previous_value, a.new_value, a.created_at,
              u.full_name as actor_name
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.actor_user_id
       WHERE a.entity_type IN ('FEE_ACCOUNT', 'FEE_PAYMENT')
       ORDER BY a.created_at DESC
       LIMIT 40`
    )
    .all();

  return NextResponse.json({
    totals: {
      expected: totalExpected,
      collected: totalCollected,
      outstanding: totalOutstanding,
    },
    accounts,
    payments,
    auditLogs,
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

  try {
    runInTransaction((db) => {
      const student = db
        .prepare("SELECT id FROM users WHERE id = ? AND role = 'STUDENT'")
        .get(d.studentUserId);
      if (!student) throw new Error("NOT_FOUND");

      const existing = db
        .prepare(
          `SELECT id, total_fees FROM fee_accounts
           WHERE student_user_id = ? AND academic_year = ?`
        )
        .get(d.studentUserId, d.academicYear) as { id: string; total_fees: number } | undefined;

      if (existing) {
        accountId = existing.id;
        db.prepare(
          "UPDATE fee_accounts SET total_fees = ?, updated_at = datetime('now') WHERE id = ?"
        ).run(d.totalFees, existing.id);

        writeAuditLog(db, {
          actorUserId: auth.user.id,
          action: "FEE_TOTAL_UPDATED",
          entityType: "FEE_ACCOUNT",
          entityId: existing.id,
          previousValue: { totalFees: existing.total_fees },
          newValue: { totalFees: d.totalFees, reason: d.reason || null },
        });
      } else {
        accountId = crypto.randomUUID();
        db.prepare(
          `INSERT INTO fee_accounts (id, student_user_id, academic_year, total_fees)
           VALUES (?, ?, ?, ?)`
        ).run(accountId, d.studentUserId, d.academicYear, d.totalFees);

        writeAuditLog(db, {
          actorUserId: auth.user.id,
          action: "FEE_TOTAL_SET",
          entityType: "FEE_ACCOUNT",
          entityId: accountId,
          newValue: { studentUserId: d.studentUserId, totalFees: d.totalFees, reason: d.reason || null },
        });
      }
    });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "notFound" }, { status: 404 });
    }
    return NextResponse.json({ error: "updateFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, feeAccountId: accountId });
}
