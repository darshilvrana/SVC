import { requireRole } from "@/lib/auth/session";
import { getSql } from "@/lib/db";
import { AttendanceCalendarView } from "@/components/shared/AttendanceCalendarView";
import { AttendanceTabs } from "@/components/shared/AttendanceTabs";

export default async function TeacherAttendanceCalendarPage() {
  const user = await requireRole("TEACHER");
  const sql = getSql();
  const rows = await sql<{ attendance_date: string; present_cnt: string; absent_cnt: string }[]>`
    SELECT ar.attendance_date::text,
           SUM(CASE WHEN ar.status = 'PRESENT' THEN 1 ELSE 0 END)::text AS present_cnt,
           SUM(CASE WHEN ar.status = 'ABSENT' THEN 1 ELSE 0 END)::text AS absent_cnt
    FROM attendance_records ar
    WHERE EXISTS (
      SELECT 1 FROM teacher_assignments ta
      WHERE ta.teacher_user_id = ${user.id}
        AND ta.is_active = TRUE
        AND ta.course_id = ar.course_id
        AND (ta.batch_id IS NULL OR ta.batch_id = ar.batch_id)
    )
    GROUP BY ar.attendance_date
    ORDER BY ar.attendance_date DESC
  `;

  return (
    <div>
      <AttendanceTabs baseHref="/teacher/attendance" calendarHref="/teacher/attendance-calendar" active="calendar" />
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
