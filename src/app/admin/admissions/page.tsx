import { requireRole } from "@/lib/auth/session";
import { AdminAdmissionsView } from "@/components/admin/AdminAdmissionsView";

export default async function AdminAdmissionsPage() {
  await requireRole("ADMIN");
  return <AdminAdmissionsView />;
}
