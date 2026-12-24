import { getAdminDashboardStats, getRecentAuditLogs } from "@/lib/db/queries";
import { AdminDashboardView } from "@/components/admin/AdminDashboardView";

export default function AdminDashboardPage() {
  const stats = getAdminDashboardStats();
  const recentLogs = getRecentAuditLogs(8);
  return <AdminDashboardView stats={stats} recentLogs={recentLogs} />;
}
