import { requireRole } from "@/lib/auth/session";
import { getAdminDashboardStats, getRecentAuditLogs } from "@/lib/db/queries";
import { AdminDashboardView } from "@/components/admin/AdminDashboardView";

export default async function AdminDashboardPage() {
  const user = await requireRole("ADMIN");
  const stats = await getAdminDashboardStats();
  const recentLogs = await getRecentAuditLogs(8);
  return (
    <AdminDashboardView
      stats={stats}
      recentLogs={recentLogs}
      userRole={user.role}
      userName={user.fullName}
    />
  );
}
