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
  const feeSummary = getStudentFeeSummary(user.id);
  const attendance = getStudentAttendanceSummary(user.id);
  const allTimetable = getStudentTimetableEntries(user);
  const todayJs = new Date().getDay(); // 0=Sun..6=Sat
  const todayWeekday = todayJs === 0 ? 1 : todayJs; // Mon=1..Sat=6
  const todayTimetable = allTimetable.filter((e) => e.weekday === todayWeekday);
  const schedules = getStudentTargetedSchedules(user).slice(0, 4);
  const announcements = getStudentTargetedAnnouncements(user).slice(0, 4);

  return (
    <StudentDashboardView
      user={user}
      feeSummary={feeSummary}
      attendance={attendance}
      todayTimetable={todayTimetable}
      schedules={schedules}
      announcements={announcements}
    />
  );
}
