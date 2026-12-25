import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { getSql } from "@/lib/db";
import { getTeacherDetail } from "@/lib/db/teachers";
import { AdminTeacherDetailView } from "@/components/admin/AdminTeacherDetailView";

export default async function AdminTeacherDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole("ADMIN");
  const { id } = await params;
  const teacher = await getTeacherDetail(id);
  if (!teacher) notFound();

  const sql = getSql();
  const [courses, subjects, batches] = await Promise.all([
    sql<{ id: string; code: string; name_en: string }[]>`
      SELECT id, code, name_en FROM courses WHERE is_active = TRUE ORDER BY sort_order ASC, name_en ASC
    `,
    sql<{ id: string; course_id: string; name_en: string }[]>`
      SELECT id, course_id, name_en FROM subjects WHERE is_active = TRUE ORDER BY name_en ASC
    `,
    sql<{ id: string; course_id: string; name: string; academic_year: string }[]>`
      SELECT id, course_id, name, academic_year FROM batches WHERE is_active = TRUE ORDER BY name ASC
    `,
  ]);

  return (
    <AdminTeacherDetailView
      initialTeacher={teacher}
      courses={courses.map((c) => ({ ...c }))}
      subjects={subjects.map((s) => ({ ...s }))}
      batches={batches.map((b) => ({ ...b }))}
    />
  );
}
