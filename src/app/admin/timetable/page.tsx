import { requireRole } from "@/lib/auth/session";
import { AdminTimetableView } from "@/components/admin/AdminTimetableView";

export default async function AdminTimetablePage() {
  const user = await requireRole("ADMIN");
  return <AdminTimetableView isOwner={user.role === "OWNER"} />;
}
