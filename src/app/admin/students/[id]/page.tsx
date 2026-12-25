import { requireRole } from "@/lib/auth/session";
import { getSql } from "@/lib/db";
import { getEducationCatalog } from "@/lib/db/queries";
import { AdminStudentDetailView } from "@/components/admin/AdminStudentDetailView";

export default async function AdminStudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole("ADMIN");
  const { id } = await params;
  const sql = getSql();
  const [categories, batches] = await Promise.all([
    getEducationCatalog(true),
    sql<{ id: string; course_id: string; name: string; academic_year: string }[]>`
      SELECT id, course_id, name, academic_year
      FROM batches
      WHERE is_active = TRUE
      ORDER BY name ASC
    `,
  ]);

  return (
    <AdminStudentDetailView
      studentId={id}
      categories={categories}
      batches={batches.map((b) => ({ ...b }))}
    />
  );
}
