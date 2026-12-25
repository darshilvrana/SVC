import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { buildCsv } from "@/lib/csv";
import { listTeachers } from "@/lib/db/teachers";

export async function GET(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const { items } = await listTeachers({
    q: searchParams.get("q") ?? "",
    status: searchParams.get("status") ?? "",
    page: 1,
    pageSize: 100,
  });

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
    items.map((t) => [
      t.employeeCode,
      t.fullName,
      t.username,
      t.status,
      t.specialization ?? "",
      t.qualification ?? "",
      t.phone ?? "",
      t.email ?? "",
      t.assignmentCount,
      t.joinedAt.slice(0, 10),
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
