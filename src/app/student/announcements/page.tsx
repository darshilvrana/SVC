import { requireRole } from "@/lib/auth/session";
import { getStudentTargetedAnnouncements } from "@/lib/db/queries";
import { StudentAnnouncementsView } from "@/components/student/StudentAnnouncementsView";

export default async function StudentAnnouncementsPage() {
  const user = await requireRole("STUDENT");
  const items = await getStudentTargetedAnnouncements(user);
  return <StudentAnnouncementsView initialItems={items} />;
}
