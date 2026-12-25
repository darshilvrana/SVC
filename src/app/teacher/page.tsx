import { requireRole } from "@/lib/auth/session";
import { PortalFoundationView } from "@/components/shared/PortalFoundationView";

export default async function TeacherDashboardPage() {
  const user = await requireRole("TEACHER");
  return <PortalFoundationView portal="teacher" userName={user.fullName} />;
}
