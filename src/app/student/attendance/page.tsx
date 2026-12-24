import { requireRole } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { getStudentAttendanceSummary } from "@/lib/db/queries";
import { StudentAttendanceView } from "@/components/student/StudentAttendanceView";

export default async function StudentAttendancePage() {
  const user = await requireRole("STUDENT");
  const summary = getStudentAttendanceSummary(user.id);
  const history = getDb()
    .prepare(
      `SELECT id, attendance_date, session_label, status
       FROM attendance_records
       WHERE student_user_id = ?
       ORDER BY attendance_date DESC
       LIMIT 60`
    )
    .all(user.id) as { id: string; attendance_date: string; session_label: string; status: "PRESENT" | "ABSENT" }[];

  return <StudentAttendanceView summary={summary} history={history.map((h) => ({ ...h }))} />;
}
