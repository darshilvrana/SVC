import { requireRole } from "@/lib/auth/session";
import { getStudentTimetableData } from "@/lib/db/timetable";
import { StudentTimetableView } from "@/components/student/StudentTimetableView";

export default async function StudentTimetablePage() {
  const user = await requireRole("STUDENT");
  const { entries, windows } = await getStudentTimetableData(user);
  return (
    <StudentTimetableView
      entries={entries}
      windows={windows}
      courseName={user.courseName}
      batchName={user.batchName}
      academicYear={user.academicYear}
    />
  );
}
