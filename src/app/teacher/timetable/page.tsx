import { requireRole } from "@/lib/auth/session";
import { getTeacherTimetableData } from "@/lib/db/timetable";
import { TeacherTimetableView } from "@/components/teacher/TeacherTimetableView";

export default async function TeacherTimetablePage() {
  const user = await requireRole("TEACHER");
  const { entries, windows } = await getTeacherTimetableData(user.id);
  return <TeacherTimetableView entries={entries} windows={windows} />;
}
