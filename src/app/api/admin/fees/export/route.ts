import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { buildCsv } from "@/lib/csv";
import { getSql } from "@/lib/db";
import { getAuthoritativeAccountBalance } from "@/lib/db/finance";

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
    }[]
  >`
    SELECT fa.id, sp.student_code, u.full_name, c.name_en AS course_name, fa.academic_year
    FROM fee_accounts fa
    JOIN users u ON u.id = fa.student_user_id
    JOIN student_profiles sp ON sp.user_id = u.id
    LEFT JOIN courses c ON c.id = sp.course_id
    ORDER BY sp.student_code ASC
  `;

  const csvRows = [];
  for (const r of rows) {
    const bal = await getAuthoritativeAccountBalance(sql, r.id);
    csvRows.push([
      r.student_code,
      r.full_name,
      r.course_name ?? "",
      r.academic_year,
      bal.assignedFees,
      bal.adjustmentsTotal,
      bal.confirmedPaymentsTotal,
      bal.reversalsTotal,
      bal.remainingBalance,
    ]);
  }

  const csv = buildCsv(
    [
      "Student Code",
      "Student Name",
      "Course",
      "Academic Year",
      "Assigned Fees (INR)",
      "Adjustments (INR)",
      "Confirmed Paid (INR)",
      "Reversals (INR)",
      "Remaining (INR)",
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
