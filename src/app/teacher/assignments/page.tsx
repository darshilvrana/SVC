import { requireRole } from "@/lib/auth/session";
import { listAssignmentsForUser } from "@/lib/db/stage3";
import { getTeacherAssignments } from "@/lib/db/teachers";
import { AssignmentsView } from "@/components/shared/AssignmentsView";

export default async function TeacherAssignmentsPage() {
  const user = await requireRole("TEACHER");
  const [items, teacherAssignments] = await Promise.all([
    listAssignmentsForUser(user),
    getTeacherAssignments(user.id, true),
  ]);
  const courseMap = new Map<string, string>();
  for (const a of teacherAssignments) courseMap.set(a.courseId, a.courseName);
  const courses = Array.from(courseMap.entries()).map(([id, name_en]) => ({ id, name_en }));

  return <AssignmentsView role={user.role} initialItems={items as never} courses={courses} />;
}
