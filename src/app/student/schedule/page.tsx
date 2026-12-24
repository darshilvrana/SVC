import { requireRole } from "@/lib/auth/session";
import { getStudentTargetedSchedules } from "@/lib/db/queries";
import { StudentScheduleView } from "@/components/student/StudentScheduleView";

export default async function StudentSchedulePage() {
  const user = await requireRole("STUDENT");
  const items = await getStudentTargetedSchedules(user);
  return <StudentScheduleView items={items} />;
}
