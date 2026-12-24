import { getRecentAuditLogs } from "@/lib/db/queries";
import { AdminSettingsView } from "@/components/admin/AdminSettingsView";

export default function AdminSettingsPage() {
  const recentLogs = getRecentAuditLogs(20);
  return <AdminSettingsView recentLogs={recentLogs} />;
}
