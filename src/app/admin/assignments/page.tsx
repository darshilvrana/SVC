import { requireRole } from "@/lib/auth/session";
import { getSql } from "@/lib/db";
import { listAssignmentsForUser } from "@/lib/db/stage3";
import { AssignmentsView } from "@/components/shared/AssignmentsView";

export default async function AdminAssignmentsPage() {
  const user = await requireRole("ADMIN");
  const [items, courses] = await Promise.all([
    listAssignmentsForUser(user),
    getSql()<{ id: string; name_en: string }[]>`SELECT id, name_en FROM courses WHERE is_active = TRUE ORDER BY sort_order ASC, name_en ASC`,
  ]);
  return (
    <AssignmentsView
      role={user.role}
      initialItems={items as never}
      courses={courses.map((c) => ({ ...c }))}
    />
  );
}
