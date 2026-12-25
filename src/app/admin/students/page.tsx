import { requireRole } from "@/lib/auth/session";
import { getSql } from "@/lib/db";
import { getEducationCatalog } from "@/lib/db/queries";
import { AdminStudentsView } from "@/components/admin/AdminStudentsView";

export default async function AdminStudentsPage() {
  await requireRole("ADMIN");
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

  return <AdminStudentsView categories={categories} batches={batches.map((b) => ({ ...b }))} />;
}
