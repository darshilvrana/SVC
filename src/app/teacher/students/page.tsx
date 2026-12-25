import { requireRole } from "@/lib/auth/session";
import { getTeacherAuthorizedStudents } from "@/lib/db/teachers";
import { TeacherStudentsView } from "@/components/teacher/TeacherStudentsView";

export default async function TeacherStudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ courseId?: string; batchId?: string }>;
}) {
  const user = await requireRole("TEACHER");
  const sp = await searchParams;
  const { assignments, students } = await getTeacherAuthorizedStudents(user.id);

  return (
    <TeacherStudentsView
      assignments={assignments}
      initialStudents={students}
      initialCourseId={sp.courseId ?? ""}
    />
  );
}
