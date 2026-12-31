import { requireRole } from "@/lib/auth/session";
import { AdminSmsView } from "@/components/admin/AdminSmsView";

export default async function AdminSmsPage() {
  await requireRole("ADMIN");
  return <AdminSmsView />;
}
