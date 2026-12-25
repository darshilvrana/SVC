import { requireRole } from "@/lib/auth/session";
import { getTeacherDashboardData } from "@/lib/db/teachers";
import { TeacherDashboardView } from "@/components/teacher/TeacherDashboardView";

export default async function TeacherDashboardPage() {
  const user = await requireRole("TEACHER");
  const data = await getTeacherDashboardData(user.id);

  return (
    <TeacherDashboardView
      fullName={user.fullName}
      assignments={data.assignments}
      metrics={data.metrics}
      todayClasses={data.todayClasses}
      recentStudents={data.recentStudents}
    />
  );
}
