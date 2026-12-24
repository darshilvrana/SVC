import { requireRole } from "@/lib/auth/session";
import {
  getStudentAttendanceSummary,
  getStudentFeeSummary,
  getStudentTargetedAnnouncements,
  getStudentTargetedSchedules,
  getStudentTimetableEntries,
} from "@/lib/db/queries";
import { StudentDashboardView } from "@/components/student/StudentDashboardView";

export default async function StudentDashboardPage() {
  const user = await requireRole("STUDENT");
  const [feeSummary, attendance, allTimetable, allSchedules, allAnnouncements] =
    await Promise.all([
      getStudentFeeSummary(user.id),
      getStudentAttendanceSummary(user.id),
      getStudentTimetableEntries(user),
      getStudentTargetedSchedules(user),
      getStudentTargetedAnnouncements(user),
    ]);

  const todayJs = new Date().getDay();
  const todayWeekday = todayJs === 0 ? 1 : todayJs;
  const todayTimetable = allTimetable.filter((e) => e.weekday === todayWeekday);

  return (
    <StudentDashboardView
      user={user}
      feeSummary={feeSummary}
      attendance={attendance}
      todayTimetable={todayTimetable}
      schedules={allSchedules.slice(0, 4)}
      announcements={allAnnouncements.slice(0, 4)}
    />
  );
}
