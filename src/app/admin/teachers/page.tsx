import { requireRole } from "@/lib/auth/session";
import { AdminTeachersView } from "@/components/admin/AdminTeachersView";

export default async function AdminTeachersPage() {
  await requireRole("ADMIN");
  return <AdminTeachersView />;
}
