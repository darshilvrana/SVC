import { requireRole } from "@/lib/auth/session";
import { getSql } from "@/lib/db";
import { listExaminationsForUser } from "@/lib/db/phase5b";
import { ExamsView } from "@/components/shared/ExamsView";

export default async function AdminExamsPage() {
  const user = await requireRole("ADMIN");
  const [items, courses] = await Promise.all([
    listExaminationsForUser(user),
    getSql()<{ id: string; name_en: string }[]>`SELECT id, name_en FROM courses WHERE is_active = TRUE ORDER BY sort_order ASC, name_en ASC`,
  ]);
  return <ExamsView role={user.role} initialItems={items as never} courses={courses.map((c) => ({ ...c }))} />;
}
