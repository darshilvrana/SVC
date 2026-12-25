import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { buildCsv } from "@/lib/csv";
import { getSql, toIsoStringSafe, toNumber } from "@/lib/db";
import { computeFeeSummary } from "@/lib/db/queries";

export async function GET(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const categoryId = (searchParams.get("categoryId") ?? "").trim();
  const courseId = (searchParams.get("courseId") ?? "").trim();
  const status = (searchParams.get("status") ?? "").trim();

  const sql = getSql();
  const rows = await sql<
    {
      student_code: string;
      full_name: string;
      username: string;
      status: string;
      phone: string | null;
      email: string | null;
      guardian_name: string | null;
      guardian_phone: string | null;
      category_name: string | null;
      course_name: string | null;
      batch_name: string | null;
      academic_year: string;
      joined_at: Date | string;
      total_fees: string;
      paid_fees: string;
    }[]
  >`
    SELECT
      sp.student_code, u.full_name, u.username, u.status, u.phone, u.email,
      sp.guardian_name, sp.guardian_phone,
      ec.name_en AS category_name, c.name_en AS course_name, b.name AS batch_name,
      sp.academic_year, sp.joined_at,
      COALESCE(fa.total_fees, 0)::text AS total_fees,
      COALESCE((
        SELECT SUM(fp.amount) FROM fee_payments fp
        WHERE fp.fee_account_id = fa.id AND fp.status = 'CONFIRMED'
      ), 0)::text AS paid_fees
    FROM users u
    JOIN student_profiles sp ON sp.user_id = u.id
    LEFT JOIN education_categories ec ON ec.id = sp.category_id
    LEFT JOIN courses c ON c.id = sp.course_id
    LEFT JOIN batches b ON b.id = sp.batch_id
    LEFT JOIN fee_accounts fa ON fa.student_user_id = u.id AND fa.academic_year = sp.academic_year
    WHERE u.role = 'STUDENT'
      AND (${q} = '' OR LOWER(u.full_name) LIKE ${`%${q}%`} OR LOWER(sp.student_code) LIKE ${`%${q}%`} OR LOWER(u.username) LIKE ${`%${q}%`})
      AND (${categoryId} = '' OR sp.category_id = ${categoryId})
      AND (${courseId} = '' OR sp.course_id = ${courseId})
      AND (${status} = '' OR u.status = ${status})
    ORDER BY sp.student_code ASC
  `;

  const csv = buildCsv(
    [
      "Student Code",
      "Full Name",
      "Username",
      "Status",
      "Category",
      "Course",
      "Batch",
      "Academic Year",
      "Phone",
      "Email",
      "Guardian Name",
      "Guardian Phone",
      "Total Fees (INR)",
      "Paid Fees (INR)",
      "Remaining Fees (INR)",
      "Fee Status",
      "Joined At",
    ],
    rows.map((r) => {
      const fee = computeFeeSummary(toNumber(r.total_fees), toNumber(r.paid_fees));
      return [
        r.student_code,
        r.full_name,
        r.username,
        r.status,
        r.category_name ?? "",
        r.course_name ?? "",
        r.batch_name ?? "",
        r.academic_year,
        r.phone ?? "",
        r.email ?? "",
        r.guardian_name ?? "",
        r.guardian_phone ?? "",
        fee.totalFees,
        fee.paidFees,
        fee.remainingFees,
        fee.status,
        toIsoStringSafe(r.joined_at).slice(0, 10),
      ];
    })
  );

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="svc-students-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
