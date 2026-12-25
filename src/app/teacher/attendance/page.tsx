import { requireRole } from "@/lib/auth/session";
import { getTeacherAssignments } from "@/lib/db/teachers";
import { TeacherAttendanceView } from "@/components/teacher/TeacherAttendanceView";
import { AttendanceTabs } from "@/components/shared/AttendanceTabs";

export default async function TeacherAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ courseId?: string; batchId?: string }>;
}) {
  const user = await requireRole("TEACHER");
  const sp = await searchParams;
  const assignments = await getTeacherAssignments(user.id, true);

  return (
    <div>
      <AttendanceTabs baseHref="/teacher/attendance" calendarHref="/teacher/attendance-calendar" active="list" />
      <TeacherAttendanceView
        assignments={assignments}
        initialCourseId={sp.courseId ?? ""}
        initialBatchId={sp.batchId ?? ""}
      />
    </div>
  );
}
