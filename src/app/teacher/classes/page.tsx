import { requireRole } from "@/lib/auth/session";
import { getTeacherAssignments } from "@/lib/db/teachers";
import { TeacherClassesView } from "@/components/teacher/TeacherClassesView";

export default async function TeacherClassesPage() {
  const user = await requireRole("TEACHER");
  const assignments = await getTeacherAssignments(user.id, true);
  return <TeacherClassesView assignments={assignments} />;
}
