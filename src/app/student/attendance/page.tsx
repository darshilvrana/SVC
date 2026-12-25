import { requireRole } from "@/lib/auth/session";
import { getSql } from "@/lib/db";
import { getStudentAttendanceSummary } from "@/lib/db/queries";
import { StudentAttendanceView } from "@/components/student/StudentAttendanceView";
import { AttendanceTabs } from "@/components/shared/AttendanceTabs";

export default async function StudentAttendancePage() {
  const user = await requireRole("STUDENT");
  const sql = getSql();
  const [summary, rows] = await Promise.all([
    getStudentAttendanceSummary(user.id),
    sql<
      { id: string; attendance_date: Date | string; session_label: string; status: "PRESENT" | "ABSENT" }[]
    >`
      SELECT id, attendance_date, session_label, status
      FROM attendance_records
      WHERE student_user_id = ${user.id}
      ORDER BY attendance_date DESC
      LIMIT 60
    `,
  ]);

  const history = rows.map((h) => ({
    ...h,
    attendance_date:
      h.attendance_date instanceof Date
        ? h.attendance_date.toISOString().slice(0, 10)
        : String(h.attendance_date).slice(0, 10),
  }));

  return (
    <div>
      <AttendanceTabs baseHref="/student/attendance" calendarHref="/student/attendance-calendar" active="list" />
      <StudentAttendanceView summary={summary} history={history} />
    </div>
  );
}
