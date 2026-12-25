import { requireRole } from "@/lib/auth/session";
import { getSql } from "@/lib/db";
import { AttendanceCalendarView } from "@/components/shared/AttendanceCalendarView";

export default async function ParentAttendanceCalendarPage() {
  const user = await requireRole("PARENT");
  const sql = getSql();
  const rows = await sql<{ attendance_date: string; present_cnt: string; absent_cnt: string }[]>`
    SELECT ar.attendance_date::text,
           SUM(CASE WHEN ar.status = 'PRESENT' THEN 1 ELSE 0 END)::text AS present_cnt,
           SUM(CASE WHEN ar.status = 'ABSENT' THEN 1 ELSE 0 END)::text AS absent_cnt
    FROM attendance_records ar
    JOIN parent_student_links l
      ON l.student_user_id = ar.student_user_id
     AND l.parent_user_id = ${user.id}
     AND l.is_verified = TRUE
    GROUP BY ar.attendance_date
    ORDER BY ar.attendance_date DESC
  `;

  return (
    <AttendanceCalendarView
      records={rows.map((r) => ({
        date: r.attendance_date,
        present: Number.parseInt(r.present_cnt, 10) || 0,
        absent: Number.parseInt(r.absent_cnt, 10) || 0,
      }))}
    />
  );
}
