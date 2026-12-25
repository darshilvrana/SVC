import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { buildCsv } from "@/lib/csv";
import { getSql, toNumber } from "@/lib/db";
import { computeLedgerBalance } from "@/lib/finance";

export async function GET() {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const sql = getSql();
  const rows = await sql<
    {
      student_code: string;
      full_name: string;
      course_name: string | null;
      academic_year: string;
      total_fees: string;
      paid_fees: string;
    }[]
  >`
    SELECT sp.student_code, u.full_name, c.name_en AS course_name, fa.academic_year,
           fa.total_fees::text,
           COALESCE((
             SELECT SUM(fp.amount) FROM fee_payments fp
             WHERE fp.fee_account_id = fa.id AND fp.status = 'CONFIRMED'
           ), 0)::text AS paid_fees
    FROM fee_accounts fa
    JOIN users u ON u.id = fa.student_user_id
    JOIN student_profiles sp ON sp.user_id = u.id
    LEFT JOIN courses c ON c.id = sp.course_id
    ORDER BY sp.student_code ASC
  `;

  const csv = buildCsv(
    ["Student Code", "Student Name", "Course", "Academic Year", "Assigned Fees (INR)", "Paid Fees (INR)", "Remaining (INR)"],
    rows.map((r) => {
      const bal = computeLedgerBalance({
        assignedFees: toNumber(r.total_fees),
        adjustmentsTotal: 0,
        confirmedPaymentsTotal: toNumber(r.paid_fees),
        reversalsTotal: 0,
      });
      return [r.student_code, r.full_name, r.course_name ?? "", r.academic_year, bal.assignedFees, bal.confirmedPaymentsTotal, bal.remainingBalance];
    })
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
