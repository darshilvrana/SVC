import { getDb } from "@/lib/db";
import { getEducationCatalog } from "@/lib/db/queries";
import { AdminStudentsView } from "@/components/admin/AdminStudentsView";

export default function AdminStudentsPage() {
  const categories = getEducationCatalog(true);
  const batches = getDb()
    .prepare("SELECT id, course_id, name, academic_year FROM batches WHERE is_active = 1 ORDER BY name ASC")
    .all() as { id: string; course_id: string; name: string; academic_year: string }[];

  return <AdminStudentsView categories={categories} batches={batches.map((b) => ({ ...b }))} />;
}
