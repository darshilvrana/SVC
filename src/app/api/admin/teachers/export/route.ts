import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { buildCsv } from "@/lib/csv";
import { getSql, toIsoStringSafe } from "@/lib/db";

export async function GET(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const status = (searchParams.get("status") ?? "").trim();

  const sql = getSql();
  const rows = await sql<
    {
      employee_code: string;
      full_name: string;
      username: string;
      status: string;
      specialization: string | null;
      qualification: string | null;
      phone: string | null;
      email: string | null;
      assignment_count: string;
      joined_at: Date | string;
    }[]
  >`
    SELECT
      tp.employee_code, u.full_name, u.username, u.status,
      tp.specialization, tp.qualification, u.phone, u.email, tp.joined_at,
      (
        SELECT COUNT(*)::text FROM teacher_assignments ta
        WHERE ta.teacher_user_id = u.id AND ta.is_active = TRUE
      ) AS assignment_count
    FROM users u
    JOIN teacher_profiles tp ON tp.user_id = u.id
    WHERE u.role = 'TEACHER'
      AND (
        ${q} = ''
        OR LOWER(u.full_name) LIKE ${`%${q}%`}
        OR LOWER(u.username) LIKE ${`%${q}%`}
        OR LOWER(tp.employee_code) LIKE ${`%${q}%`}
        OR LOWER(COALESCE(tp.specialization, '')) LIKE ${`%${q}%`}
      )
      AND (${status} = '' OR u.status = ${status})
    ORDER BY tp.employee_code ASC
  `;

  const csv = buildCsv(
    [
      "Employee Code",
      "Full Name",
      "Username",
      "Status",
      "Specialization",
      "Qualification",
      "Phone",
      "Email",
      "Active Assignments",
      "Joined At",
    ],
    rows.map((t) => [
      t.employee_code,
      t.full_name,
      t.username,
      t.status,
      t.specialization ?? "",
      t.qualification ?? "",
      t.phone ?? "",
      t.email ?? "",
      Number.parseInt(t.assignment_count, 10) || 0,
      toIsoStringSafe(t.joined_at).slice(0, 10),
    ])
  );

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="svc-teachers-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
