import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { buildCsv } from "@/lib/csv";
import { getSql, toNumber } from "@/lib/db";
import { getAuthoritativeAccountBalance } from "@/lib/db/finance";
import { getInstallmentAccountState } from "@/lib/db/installment-fees";
import { formatInstallmentStatusLabel } from "@/lib/fees/installment-fees";

export async function GET() {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const sql = getSql();
  const rows = await sql<
    {
      id: string;
      student_code: string;
      full_name: string;
      course_name: string | null;
      academic_year: string;
      branch: string | null;
      academic_category: string | null;
      class_label: string | null;
      installment_total_amount: string | null;
    }[]
  >`
    SELECT fa.id, sp.student_code, u.full_name, c.name_en AS course_name, fa.academic_year,
           COALESCE(fa.branch, sp.branch) AS branch,
           COALESCE(fa.academic_category, sp.academic_category) AS academic_category,
           COALESCE(fa.class_label, sp.class_label) AS class_label,
           fa.installment_total_amount::text
    FROM fee_accounts fa
    JOIN users u ON u.id = fa.student_user_id
    JOIN student_profiles sp ON sp.user_id = u.id
    LEFT JOIN courses c ON c.id = sp.course_id
    ORDER BY sp.student_code ASC
  `;

  const csvRows = [];
  for (const r of rows) {
    const [bal, inst] = await Promise.all([
      getAuthoritativeAccountBalance(sql, r.id),
      r.installment_total_amount !== null ? getInstallmentAccountState(sql, r.id) : Promise.resolve(null),
    ]);

    const statusText = inst
      ? formatInstallmentStatusLabel(inst.status)
      : bal.remainingBalance === 0 && bal.assignedFees > 0
      ? "Paid"
      : bal.confirmedPaymentsTotal > 0
      ? "Partially Paid"
      : "Unpaid";

    csvRows.push([
      r.student_code,
      r.full_name,
      r.branch ?? "",
      r.academic_category ?? "",
      r.class_label ?? "",
      r.course_name ?? "",
      r.academic_year,
      inst?.effectivePlanMode ?? "LEGACY",
      inst ? inst.firstInstallmentAmount : "",
      inst ? inst.firstInstallmentPaid : "",
      inst ? inst.secondInstallmentAmount : "",
      inst ? inst.secondInstallmentPaid : "",
      inst ? inst.installmentTotalAmount : bal.assignedFees,
      inst ? inst.fullPaymentDiscountAmount : "",
      bal.adjustmentsTotal,
      inst ? inst.totalPaid : toNumber(bal.confirmedPaymentsTotal),
      bal.reversalsTotal,
      inst ? inst.remainingBalance : bal.remainingBalance,
      statusText,
    ]);
  }

  const csv = buildCsv(
    [
      "Student Code",
      "Student Name",
      "Branch",
      "Category",
      "Class",
      "Course",
      "Academic Year",
      "Payment Plan",
      "1st Inst. Fee (INR)",
      "1st Inst. Paid (INR)",
      "2nd Inst. Fee (INR)",
      "2nd Inst. Paid (INR)",
      "Total Fee (INR)",
      "Discounted Full Fee (INR)",
      "Adjustments (INR)",
      "Confirmed Paid (INR)",
      "Reversals (INR)",
      "Remaining (INR)",
      "Status",
    ],
    csvRows
  );

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="svc-fees-report-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
