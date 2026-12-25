import { requireRole } from "@/lib/auth/session";
import { getTeacherAssignments } from "@/lib/db/teachers";
import { TeacherAttendanceView } from "@/components/teacher/TeacherAttendanceView";

export default async function TeacherAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ courseId?: string; batchId?: string }>;
}) {
  const user = await requireRole("TEACHER");
  const sp = await searchParams;
  const assignments = await getTeacherAssignments(user.id, true);

  return (
    <TeacherAttendanceView
      assignments={assignments}
      initialCourseId={sp.courseId ?? ""}
      initialBatchId={sp.batchId ?? ""}
    />
  );
}
