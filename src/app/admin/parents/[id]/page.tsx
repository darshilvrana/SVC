import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { getSql } from "@/lib/db";
import { getParentDetail } from "@/lib/db/stage3";
import { AdminParentDetailView } from "@/components/admin/AdminParentDetailView";

export default async function AdminParentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole("ADMIN");
  const { id } = await params;
  const parent = await getParentDetail(id);
  if (!parent) notFound();

  const sql = getSql();
  const students = await sql<{ id: string; full_name: string; student_code: string }[]>`
    SELECT u.id, u.full_name, sp.student_code
    FROM users u
    JOIN student_profiles sp ON sp.user_id = u.id
    WHERE u.role = 'STUDENT' AND u.status = 'ACTIVE'
    ORDER BY u.full_name ASC
  `;

  return <AdminParentDetailView parent={parent} students={students.map((s) => ({ ...s }))} />;
}
