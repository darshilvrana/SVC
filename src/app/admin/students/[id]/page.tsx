import { getDb } from "@/lib/db";
import { getEducationCatalog } from "@/lib/db/queries";
import { AdminStudentDetailView } from "@/components/admin/AdminStudentDetailView";

export default async function AdminStudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const categories = getEducationCatalog(true);
  const batches = getDb()
    .prepare("SELECT id, course_id, name, academic_year FROM batches WHERE is_active = 1 ORDER BY name ASC")
    .all() as { id: string; course_id: string; name: string; academic_year: string }[];

  return <AdminStudentDetailView studentId={id} categories={categories} batches={batches.map((b) => ({ ...b }))} />;
}
