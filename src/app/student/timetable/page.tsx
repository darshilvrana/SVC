import { requireRole } from "@/lib/auth/session";
import { getStudentTimetableEntries } from "@/lib/db/queries";
import { StudentTimetableView } from "@/components/student/StudentTimetableView";

export default async function StudentTimetablePage() {
  const user = await requireRole("STUDENT");
  const entries = await getStudentTimetableEntries(user);
  return <StudentTimetableView entries={entries} />;
}
