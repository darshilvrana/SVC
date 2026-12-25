import { requireRole } from "@/lib/auth/session";
import { getSql } from "@/lib/db";
import { listChaptersForUser } from "@/lib/db/phase5b";
import { ChaptersView } from "@/components/shared/ChaptersView";

export default async function AdminChaptersPage() {
  const user = await requireRole("ADMIN");
  const sql = getSql();
  const [items, courses, subjects] = await Promise.all([
    listChaptersForUser(user),
    sql<{ id: string; name_en: string }[]>`SELECT id, name_en FROM courses WHERE is_active = TRUE ORDER BY sort_order ASC, name_en ASC`,
    sql<{ id: string; course_id: string; name_en: string }[]>`SELECT id, course_id, name_en FROM subjects WHERE is_active = TRUE ORDER BY name_en ASC`,
  ]);
  return (
    <ChaptersView
      role={user.role}
      initialItems={items as never}
      courses={courses.map((c) => ({ ...c }))}
      subjects={subjects.map((s) => ({ ...s }))}
    />
  );
}
