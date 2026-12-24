import { getRecentAuditLogs } from "@/lib/db/queries";
import { AdminSettingsView } from "@/components/admin/AdminSettingsView";

export default async function AdminSettingsPage() {
  const recentLogs = await getRecentAuditLogs(20);
  return <AdminSettingsView recentLogs={recentLogs} />;
}
