import { getAdminDashboardStats, getRecentAuditLogs } from "@/lib/db/queries";
import { AdminDashboardView } from "@/components/admin/AdminDashboardView";

export default async function AdminDashboardPage() {
  const stats = await getAdminDashboardStats();
  const recentLogs = await getRecentAuditLogs(8);
  return <AdminDashboardView stats={stats} recentLogs={recentLogs} />;
}
