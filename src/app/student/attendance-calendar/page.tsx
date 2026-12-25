import { requireRole } from "@/lib/auth/session";
import { getSql } from "@/lib/db";
import { AttendanceCalendarView } from "@/components/shared/AttendanceCalendarView";
import { AttendanceTabs } from "@/components/shared/AttendanceTabs";

export default async function StudentAttendanceCalendarPage() {
  const user = await requireRole("STUDENT");
  const sql = getSql();
  const rows = await sql<{ attendance_date: string; present_cnt: string; absent_cnt: string }[]>`
    SELECT attendance_date::text,
           SUM(CASE WHEN status = 'PRESENT' THEN 1 ELSE 0 END)::text AS present_cnt,
           SUM(CASE WHEN status = 'ABSENT' THEN 1 ELSE 0 END)::text AS absent_cnt
    FROM attendance_records
    WHERE student_user_id = ${user.id}
    GROUP BY attendance_date
    ORDER BY attendance_date DESC
  `;
  return (
    <div>
      <AttendanceTabs baseHref="/student/attendance" calendarHref="/student/attendance-calendar" active="calendar" />
      <AttendanceCalendarView
        records={rows.map((r) => ({
          date: r.attendance_date,
          present: Number.parseInt(r.present_cnt, 10) || 0,
          absent: Number.parseInt(r.absent_cnt, 10) || 0,
        }))}
      />
    </div>
  );
}
